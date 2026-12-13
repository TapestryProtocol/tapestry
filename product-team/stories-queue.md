# Stories Queue: Tapestry Explorer

**Slug:** tapestry-explorer
**Date:** 2026-12-09
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Companion guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `product-team/guides/tapestry-explorer-design-words.md`, and `product-team/guides/tapestry-explorer-style-guide.md`. The drawings are round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (111 screens); the PRD's header links it. The owner reviewed that version on 2026-12-11, and engineering keeps it: the folder `product-team/guides/tapestry-explorer-wireframes/` holds its screens, unchanged (D57). Screen names in the stories (R3-...) are that round's.
**Status:** Approved by the owner on 2026-12-09; ready for promotion

28 stories across 5 blocks, in dependency order. After Block 1 engineering can demo the Builder's check: open the Explorer, see every concept with counts that add up, open a concept, see which of its words fail, and open a word to read each mark with its reason. After Block 4 the owner can try the fourth success measure, "I can follow Physics".

**Handoff note (for the engineering Product Owner):** create one epic umbrella and one story folder for each block: `tapestry-explorer-read`, `tapestry-explorer-connections`, `tapestry-explorer-nodes`, `tapestry-explorer-search-tapestries` and `tapestry-explorer-finish`. Then promote each story below with `/plan-feature`, referencing the PRD and the guides. The queue order is the pickup order. Story numbers here run once across the queue, and each epic numbers its own stories from 1. Three documents bind, each on its own ground: the PRD on what is in the first version, the design guide on looks and behavior, and the words file on every string, verbatim and by id. The first version only reads: no story changes the graph, publishes anything or reads a relay (D3). The Explorer is a new page, and no story changes today's pages beyond the one new entry in the account menu (D11, D27).

**What promotion should know.**

- **The owner's review of the canvas, done 2026-12-11 (D57).** The owner reviewed round 3 alone and kept every design call that waited but one: the line RL2 under the word types reason changed (call 20), and stories 4 and 6 build the new line. Call 87 stands with a layout for phones named for a later phase. Call 56 stands as drawn, and its three open cases (open question 32) come back to the owner with engineering when story 18 is planned. No built story reopens. Each story's notes name the calls it rests on, and section 11 of the PRD gives each answer. Twelve screens are behind the design guide and the words file, which bind: eleven draw the old RL2, and R3-WordNoConcept draws the reading that D53 replaced.
- **Open question 1 is engineering's.** The first version needs reads the product does not give: every node with its labels, every graph with its kind, counts that follow D7, a class thread to any depth, and a search that matches the start of a word and keeps to one tapestry. Engineering decides how to give each read when the first story that needs it reaches Architecture (stories 1, 2, 3, 14, 19, 20 and 22).
- **Questions 10 to 14: the owner decides with engineering.** On these the owner's answers differ from accepted engineering decisions: what a word is, the strict reading of a JSON Schema, the three places that hold a word's JSON, strictly equal, and one JSON Schema or two. The owner has answered all five. A node that no concept reaches is not a word (D53, question 10), and stories 14, 16 and 19 follow it. The strict reading stands, and the Explorer's marks differ from the product's own tools by design (D54, question 11), so stories 4, 6, 12 and 18 build their marks as written, and story 5 its tiers. The three places stand, every place is marked against the word's validation nodes whole, and D34 and D38 apply to every place and every pair (D55, questions 12, 14 and 31), so story 18 builds its cards and marks as written. Whether "Compared" stays strictly equal comes back to the owner at story 18's architecture gate (D55, question 13).
- **Three gaps the product team settled before the named story was promoted.** The owner settled two on 2026-12-11 (D56). When the marks column is sorted, the first press orders the rows Fails, then Could not be checked, then Passes, and the button reads "Fails first" (X243), and the next press reverses the order (story 6). "Search the whole graph" on the not-found page puts the cursor in the search box (stories 8 and 19). The third, what a tapestry's name opens in the card "Tapestries that list this concept" (story 3), was settled at story 3's planning: the tapestry opened as a word (K18), and story 12 makes the link.
- **Story 26 waits for a later phase (D58).** On 2026-12-11 the owner moved the terms panel and the hints out of the first version, so the first version ships 27 of these 28 stories. Where another story names the link "What the terms mean" (X4), the terms panel or a hint, or says that a hint comes with story 26, the first version builds none of it, and the label stands as plain text. When the later phase comes, the terms live in each instance's graph, as elements of a concept that each instance makes for itself.

---

## Block 1: Read the graph, end to end
*Suggested epic-slug: `tapestry-explorer-read`*

This block carries a reader from the account menu to the reason a word fails, reading the instance's graph in Neo4j and the Tapestry LMDB beside it, and changing nothing in the graph (D3). It delivers the frame with its role check and refusal, the Concepts table with counts that follow D7, one concept's overview and tables, one word's marks, reasons and tier, and the column of marks in a concept's Elements table. After it, engineering can demo design guide Journey 5 ("What is broken"): open the Explorer, see every concept with counts that add up, open a concept, see which of its words fail, open a word and read each mark with its reason.

---

## Story 1: Open the Explorer and see every concept

**PRD section(s):** §5.1 (entry, top bar, role line, refusal, sign-in and return); §5.5 (the first, plain form of the Concepts table); §7.4
**Persona(s):** The Builder Checking the Graph (steps 1, 2 and 5); The Owner Organizing Their Graph (step 1); The Owner Who Is Not a Developer (step 1)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** An instance's owner or admin opens the Explorer from the account menu and sees every concept the whole graph holds, by name, with its counts of sets, properties and elements, while anyone else gets a refusal, which proves the path from sign-in to a read of the graph end to end.

**Acceptance criteria:**
- [ ] An instance's owner or an admin who opens the account menu sees the entry "Explorer" after "Tapestry Dashboard", and any other signed-in reader does not see it (B1, D11). Pressing it opens the Explorer on the Concepts table of the whole graph (P1). That page has its own address, and opening the address again opens the same page (B24).
- [ ] While the Explorer checks who is signed in, the page shows the top bar and "Checking who is signed in…" (X21), with no role line, and nothing of the graph loads. If the check fails, the page shows "The Explorer could not check who is signed in." (X212) with "Try again" (X33), and "Try again" runs the check again.
- [ ] For an instance's owner the top bar reads, left to right: the Brainstorm wordmark, "Explorer" (X1), the instance's web address as plain text, the role line "Your instance" (X2) and the account button named "Account menu" (X5). For an admin the role line reads "You are an admin here" (X3). In the account menu, "The Explorer shows everything this graph holds, whichever you choose." (X6) stands under "Searching as", and switching that choice leaves every row and count of the Concepts table as it was. Choosing "Light" or "Dark" under "Appearance" in the same menu shows the Explorer in that look, and "System" follows the device (B1).
- [ ] A signed-in reader who is neither the instance's owner nor an admin sees a refusal (P13, D1): "Only the owner or an admin can open the Explorer on {host}." (X22), "You are signed in as {account name}." (X24) and "Sign in as the owner or an admin, or ask the instance's owner to add you as an admin. This address opens the same page afterwards." (X25). The page shows the top bar alone, with no role line, picker, trail or search, and no name of the thing the address asked for. The account menu still offers "Sign out".
- [ ] A signed-out reader who opens an Explorer address sees "Sign in as the owner or an admin to open the Explorer on {host}." (X26), "This address opens the same page after you sign in." (X27) and "Sign in" (X28), the one filled button of the page. After sign-in as the instance's owner or an admin, the same address opens. A reader signed out during a visit sees "You are signed out. Sign in again and you will come back to this page." (X29) with "Sign in" alone in the main area, and after sign-in the same address opens.
- [ ] The page shows the kind line "Graph · everything this instance holds" (K1) and the title "Whole graph" with no sentence under it, then one card: the caption "A concept is a category of words. Its elements are the words that belong to it." (CP1), and a table with the headings "Name", "Sets", "Properties" and "Elements" (X86). Every concept with a superset in the whole graph is a row, in name order from A to Z, whoever wrote it and whether or not it has a signed record, and no row marks its author (D2). Each count follows D7: the sets include the superset, the properties include the primary property, and every element reached through the concept's sets, down the class thread to any depth, counts once (D43). On the owner's instance on 2026-12-08 the table held 92 such rows, the row physics glossary entry read 32, 16 and 55, and the row dog read 1, 1 and 1.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The table's first read shows "Reading the concepts of this graph…" (X85) over still skeleton rows, and a failed first read shows "The Explorer could not read {name}." (X43) in the table's card with "Try again". Counts that arrive after the names show a still skeleton bar in each cell. Counts that fail read "Not counted" (X40), under a strip that reads X43 with "the counts" for {name} (B34) and "Try again". A whole graph with no concept shows "No concepts yet." and "The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them." (L16).

**Dependencies:** None.

**Notes for engineering:** Design: P1, P13, B1 (the frame without the terms panel), B2 and the first columns of B5; screens R3-TopBar, R3-TopBarMenu, R3-TopBarAdmin, R3-Refused, R3-RefusedSignedOut, R3-DarkRefused, R3-Concepts and R3-LoadingConcepts. The Explorer reads the instance's graph in Neo4j, and the Tapestry LMDB beside it, where story 4 looks for a word's Tapestry JSON (§7.1, D33). A node with no signed record shows like any other, the Explorer reads no relay, and nothing in it publishes or changes the graph (D3). Every list reads from everyone's point of view, which is the product team's reading of D2, confirmed by the owner on 2026-12-11 (D57, design call 27). From the instance owner's point of view the 16 nodes by four other authors on the owner's instance on 2026-12-08 would drop out of the lists. The address carries no point of view. On 2026-12-08 the product's own list of concepts counted one property for every concept, stopped five levels down and counted only some kinds of node as elements, so engineering decides how to give counts that follow D7 (open question 1). The count of properties counts property nodes only (D57). The role line and the web address in the top bar are a must-ship line, which the owner confirmed on 2026-12-11 (D57, design call 25). Words stand where pictograms would stand in the top bar and the account menu (D57, design call 10). The entry's place in the menu is design call 26, and the account button and the identity header stay the product's own (design call 89). No screen draws the reader signed out during a visit (design call 86). Sign-in itself is the product's existing one, and the settings page keeps its name "Firmware Explorer" (D15). On the canvas the refusal names the reader by a sample key (X23), and the product shows X24 in its place. Only an instance's owner and its admins open the Explorer (D1). An agent that holds an admin account is no reader of these pages (D18). Keeping the Explorer to the owner and admins does not make the graph private (open question 45), and the first version is for a person's own instance (D13). The rest of the frame arrives with later stories: the link "What the terms mean" (X4) and the terms panel with story 26, the trail and "Copy link" with story 7, search with story 19, the graph picker with story 20, the list toggle and "Preview" with story 25, and the tabs "Concepts", "Nodes" and "Picture" (X172) with stories 14 and 21. Story 2 adds "Sits under", the concept headers with no superset, the total line, sorting, the filter box and paging, so until it ships the table lists its rows on one page. Story 3 makes each name open its concept.

---

## Story 2: The Concepts table in full, and the rules every table shares

**PRD section(s):** §5.5; §6 (Concept, Count)
**Persona(s):** The Builder Checking the Graph (steps 2 and 3, where a count is off); The Owner Organizing Their Graph (steps 1 and 3); The Owner Who Is Not a Developer (step 1)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** The Concepts table gains "Sits under" and its filter choices, lists every concept header that has no superset in this graph, whoever wrote it, and follows the rules that every table of the Explorer shares: the description on request, sorting, filtering and paging.

**Acceptance criteria:**
- [ ] The fifth heading "Sits under" (X86) reads one of five for each row: "This is the concept **word**" (X88), "Under **{concept}**, then **{concept}**" (X89), "Under **{concept}**. Outside the concept **word**" (X90), "Under no other concept. Outside the concept **word**" (X91) or "No superset in this graph" (X92). A chain of one step reads as in "Under **word**", and each further step adds ", then **{concept}**". Each concept's name in the cell is a link. On 2026-12-08 the row tapestry read "Under **graph**, then **word**", and the row draft nip read "Under **custom nip**, then **written content**. Outside the concept **word**".
- [ ] Each concept header that has no superset in this graph is a row that reads 0, 0, 0 and "No superset in this graph" (X92), whoever wrote it, and nothing in the row names its author (D2, D41). On the owner's instance on 2026-12-08 the whole graph held 98 rows: 92 concepts with a superset and 6 such headers. Six names stood on two rows each, because two concept headers share each name.
- [ ] The filter choices read "All {n}", "The concept **word** and what sits under it {n}", "Outside the concept **word** {n}" and "No superset in this graph {n}" (X87). Choosing one lists only its rows, and the last three counts add up to the first. On 2026-12-08 the whole graph read 98, 27, 65 and 6, and the counts 27 and 65 are inferred.
- [ ] A disclosure triangle at the start of a row that has a description shows the description under the name, three lines, then "Show all" (X70). A row with no description has no triangle. The table opens sorted by name, A to Z. Each heading holds the term, then a sort button that reads "Sort", or on the sorted column "A to Z" or "Z to A", and "Low to high" or "High to low" on a column of numbers (X78).
- [ ] A table of one page shows its total as the count with its noun (L20). With more than 25 rows the table shows 25 rows to a page, with "Previous" and "Next" (X71) and the total "{a} to {b} of {n}" (X72), as in "1 to 25 of 98". A last page of one row reads "Row {n} of {n}" (X75). A table of more than 40 pages adds the box "Go to page" (X76), and a page number past the end opens the last page.
- [ ] With more than 10 rows the box "Filter these concepts by name" (X79) shows, and it filters the whole table by name, on every page. Typing in it, choosing a filter choice or sorting returns to page 1, and the total then reads "{m} of {n} {things}" (X73), as in "12 of 98 concepts", or "{a} to {b} of {m} that match, of {n}" (X74) above 25 matches. The address carries the filter text, the filter choice, the sort and the page, and opening it again shows the same rows (B24).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The "Sits under" cells and the counts of the filter choices show a still skeleton bar until they arrive. A "Sits under" cell that fails reads "Not read" (X40), under the strip X43 for "the counts" with "Try again". A table that already shows rows keeps them while the next page, a sort or a filter reads, and its total line reads "Reading rows {a} to {b}…" (X77). If that read fails, the rows stay under the strip "The Explorer could not read the next rows. The rows below are the last ones it read." (X35) with "Try again". A filter that matches nothing reads "No {thing} here has “{text}” in its name." (X80) with "Clear the filter" (B34).

**Dependencies:** Story 1 must ship first because this story completes the Concepts table that story 1 opens.

**Notes for engineering:** Design: P1 and B5, with B4 and B34; screens R3-Concepts, R3-ConceptsPage2, R3-ConceptsOutside, R3-FilterNothing, R3-NarrowConcepts and R3-DarkConcepts. B4 holds for every table of the Explorer, and later stories reuse it without restating it: the name is the link and a click on the rest of a row does nothing (design call 28), a row is 48 px high, a count carries its noun and thousands take a comma, numbers stand right-aligned, the heading row stays in view while the table scrolls, a wide table scrolls sideways inside its card, and a table with 0 rows shows its own nothing-to-show block and no total line. "Sits under" and its filter serve the first part of the owner's test in D29: a reader finds a concept that the concept word does not reach. Bringing such a concept under the concept word is a Phase 2 change (open question 15). The owner kept the label "Sits under" (D57, design call 2), and "subset of" stands in its hint (T16), which story 26 adds. The 98 rows and the fourth filter choice are design call 14. The counts 27 and 65 stay inferred until one read for each concept settles them, and open question 1 covers the reads. The owner kept everyone's point of view, so the six headers by other authors stay (D57). The six names that stand on two rows each on 2026-12-08 are nostr event tagging, nostr relay, nostr user tag, tag, tag pinning and tagging with specific tag, and rows 26 to 50 hold the first three pairs (R3-ConceptsPage2). The page of such a header (P6, B30) arrives with story 16. Each concept's name in "Sits under" opens its overview once story 3 ships. "Preview" at the end of each row (X69) arrives with the preview panel in story 25, and the hints on the headings that name a term arrive with story 26. The filter box stands apart from search (design call 29), which story 19 adds. "Go to page" takes a whole number, Enter opens that page, and any other entry opens no page (design call 88). Paging at 25 rows is design call 30, and the two buttons in a heading are design call 33. Inside a tapestry the table lists the concepts that the tapestry's own list names, with the four choices at that tapestry's counts (story 22).

---

## Story 3: One concept: its overview and its tables

**PRD section(s):** §5.9 (without the marks and the pictures); §6 (Concept, Core node, Set, Property, Relationship, Count)
**Persona(s):** The Builder Checking the Graph (steps 1, 2 and 3); The Owner Organizing Their Graph (step 3); The Owner Who Is Not a Developer (step 2)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** A reader opens a concept from the Concepts table and reads what it is, how much it holds and where it sits, then each of its elements, sets, properties, core nodes and relationships in a table of its own.

**Acceptance criteria:**
- [ ] A concept's name in the Concepts table, or a concept's name in "Sits under", opens the concept's page (P5, B25), and a click on the rest of the row does nothing. The page shows the kind line "Concept · a category of words" (K3), the concept's name as title, the sentence of K3, "Its elements are the words that belong to it. Its sets are named groups of those elements. Its properties are the fields those elements have.", and the tabs "Overview", "Elements", "Sets", "Properties", "Core nodes" and "Relationships" (X177). It opens on "Overview". Each tab has its own address, and opening the address again opens that tab (B24). The tables under "Elements", "Sets", "Properties" and "Relationships" sort, filter by name and page by the shared rules that story 2 sets (B4). Their filter boxes read "Filter these elements by name", "Filter these sets by name", "Filter these properties by field name" and "Filter these relationships by the name at either end" (X79). The address carries a table's filter text, filter choice, sort and page.
- [ ] "Overview" (B6) shows "Names", as in "dog (singular) · dogs (plural)", and "Description" (X93), six lines, then "Show all". The three counts follow as links to their tables, "{n} sets", "{n} properties" and "{n} elements" (X94), or "1 set", "1 property" and "1 element" (W6), and each count equals the total of the table it opens and the number in the concept's row of the Concepts table (D7). The card "Under which concepts" (X95) holds one line for each step of the chain, starting at this concept and going up, "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}." (X96), with the names of the two sets as links, and for a concept outside the concept **word** it ends with "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this." (X97). The card "Tapestries that list this concept" lists each as a link, or reads "No tapestry lists this concept." (X98). The quiet link "Open the concept header as a word" (X99) ends the tab. On 2026-12-08 dog read "1 set", "1 property" and "1 element", its card ended with X97, and no tapestry listed it.
- [ ] "Elements" (B7) lists every element reached through the concept's sets, each once, down the class thread to any depth (D43), under the headings "Name" and "Directly in these sets" (X102). "Directly in these sets" names the first two sets that hold the element itself, the superset first, then "and {n} more" (X82), each set a link, and opening the row lists them all. On 2026-12-08 the Elements table of dog held one row, Rover, and that of custom nip held eleven.
- [ ] "Sets" (B31) shows the caption "Named groups of the elements of the concept **{concept}**. The superset holds them all." (CP4) and the headings "Name", "Sits inside" and "Elements directly in it" (X121). It lists every set under the superset, and the superset is a row too, with the caption "superset" under its name. "Sits inside" names the first two parent sets, then "and {n} more", or reads "No set" (X148). "Core nodes" (B31) shows the caption "The eight nodes that define the concept itself." (CP6), the headings "Role", "Name" and "Labels" (X122), and eight rows in this order: concept header, superset, JSON Schema, primary property, set of properties, property tree graph, concept graph, core nodes graph, with the total "8 nodes" (L20). A concept with no JSON Schema reads "JSON Schema · Not set" (X123) in that row (B33).
- [ ] "Properties" (B9) shows the caption "The fields an element of the concept **{concept}** can have, each as a property node." (CP5) and the headings "Field name", "JSON type", "Required", "Parent property" and "Takes its values from" (X116). It lists every property node that the graph joins under the primary property, to any depth, the primary property included. "JSON type" reads the plain word and the stored word, as in "text (string)" (X117). "Required" reads "Yes" or "No". "Takes its values from" names the concept as a link, or reads "No concept" (X118) when empty. Fields that the JSON Schema names with no property node stand in the note X119 under the table, and the count leaves them out. On 2026-12-08 dog showed its primary property alone, then "The concept **dog** has one property node, its primary property. No property sits under it." (X120) and "The JSON Schema of the concept **dog** also names 3 fields that have no property node: slug, breed, name." (X119).
- [ ] "Relationships" (B8) shows the caption "The relationships that the graphs of the concept **{concept}** list, and those along its class thread." (CP7) and the headings "From", "Relationship type", "To" and "Listed by" (X112). It lists the relationships that the concept's own graphs list and those along its class thread (D42, D43), and "Listed by" reads "the concept graph", "the core nodes graph", "the property tree graph" or "the class thread" (X113). "From" and "To" are links to the two nodes (B25). A type filter above the table holds one button for each type with its count, and several can be on at once. It opens with every type on except HAS_ELEMENT, beside the line "The Elements tab lists the HAS_ELEMENT relationships, one for each element in a set." (X114), and turning HAS_ELEMENT on adds those rows. On 2026-12-08 dog opened on "8 relationships" and held 9 with HAS_ELEMENT.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The page first reads under "Reading {name}…" (X85) while the top bar stays. A table's first read shows a caption over still skeleton rows, as in "Reading the elements of the concept **{concept}**…" (X85), and a failed read shows X43 in the table's card with "Try again". Each card of "Overview" shows skeleton lines under its title while it reads, and X43 with "Try again" when its read fails. A concept with no elements shows "No elements yet." (X107) and "The words that belong to the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them." (X108), as the concept image did on 2026-12-08. A type filter that leaves no row reads "No relationship of the chosen types." (X115). A filter that matches nothing reads X80, or "No relationship here has “{text}” in the name at either end." (X81) on the Relationships table, with "Clear the filter".

**Dependencies:** Story 2 must ship first because a concept opens from the Concepts table and its "Sits under" cell, and its tables follow the shared rules of B4 that story 2 sets.

**Notes for engineering:** Design: P5, with B6, B7, B31, B9, B8 and B33; screens R3-Dog, R3-DogElements, R3-DogSets, R3-DogProperties, R3-DogCoreNodes, R3-DogRelationships, R3-CustomNip, R3-CustomNipElements, R3-JsonSchemaConcept, R3-EmptyConcept, R3-LongDescription and R3-DarkDog. What one concept holds follows D42 and D43: the nodes and relationships that its own graphs list (its property tree graph, concept graph and core nodes graph, and any further graph that the core nodes graph names), then its class thread in the graph to any depth, which brings in every set under the superset and every element in them. On 2026-12-08 no graph listed a set other than a superset, or any element, and the concept graph's own read of the class thread stopped five levels down (open question 1). An element directly in several sets of one concept counts once (D7). Every table on the page lists every author's nodes with no mark of the author, and every count covers them (D2). Every list takes everyone's point of view on every visit (D57). A concept sits under another when its superset sits inside a set of the other. X97 serves the identify and diagnose parts of the owner's test in D29, and the fix belongs to Phase 2 (open question 15, design call 63). The Properties table lists property nodes only, and the note names the other fields (D57, design call 15). Opening the Relationships table without HAS_ELEMENT is design call 5, and the column "Listed by" is design call 46. The canvas takes each count from the rows of the concept's own table (D57). The owner kept the label "Sits under" in criterion 1 (D57). No concept lacked a JSON Schema on 2026-12-08, so every screen of that state is a declared sample. B33 lands across three stories: its Core nodes row here, its Elements table with X110 in story 6, and its words at Tier 1 with TL4 in story 5. Later stories add the rest of this page: the marks in "Elements", with the caption CP3 and the third heading of X102, in story 6; the tab "Pictures" in story 24; "Preview" and the list panel in story 25; the hints on headings in story 26; and the trail in story 7. Element names open the word page of story 4. Set names, core node names and the JSON Schema node open word pages that story 12 gives their block. A relationship type opens the page of story 13. The sources do not say what a tapestry's name in the card "Tapestries that list this concept" (X98) opens: the tapestry opened as a word (K18, story 12), whose link X157 makes it the graph in view, or the tapestry's page as the graph in view (P4, story 22). The product team gives the target, and the story that builds that page makes the link lead there. The quiet link X99 opens the concept header's word page, which stories 4 and 5 build, and the kind line of a concept header opened as a word (K8) comes with story 12. A whole page whose read fails shows the failure panel of P15, which story 27 adds.

---

## Story 4: One word: each validation node's mark and its reason

**PRD section(s):** §5.11 (the head and the cards "Validation nodes" and "Which concepts it belongs to"); §6 (Word, Validation node, Validation result); §7.3
**Persona(s):** The Builder Checking the Graph (steps 2 and 3); The Owner Organizing Their Graph (step 4); The Owner Who Is Not a Developer (step 3)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** A reader opens a word from a concept's Elements table and reads, for each JSON Schema of the concepts the graph joins the word to, one of three marks with its reason in plain words and a line under each reason.

**Changed at its planning (2026-12-11, PRD D59):** a mark reads the word's Tapestry JSON in the Tapestry LMDB alone, whole and strictly, and no other place. A word with no Tapestry JSON fails as not built, with RS4 or RS5 in their new words and RL1. RS9 and RL3 no longer serve this page, and the graphContext rule and open question 32 no longer bear on a mark. A row of "Validation nodes" is a JSON Schema node from which a validation thread runs to the word. Criteria 3 to 5 below read as D59 changes them. The harness story `tapestry-explorer-read` 5 (Loom A11.4) holds the criteria as built, with the owner's calls at its planning.

**Acceptance criteria:**
- [ ] A word's name in a concept's Elements table opens the word's page (P7), seen from that concept (B11). The head shows the kind line "Word · an element of **{concept}**" (K5) for a word of one concept or "Word · an element of {n} concepts" (K6) for a word of several, the word's name as title, and "A node whose data is expected to be JSON." (T2). When the word fails the concept it is seen from, the "Fails" mark, its first reason and the reason's line stand under the title. The page has its own address, which carries the concept the word is seen from, and opening it again shows the word seen from that concept (B24).
- [ ] The card "Validation nodes", with the caption "What the Explorer checks this word against." (X130), holds one row for each JSON Schema of the concepts the graph joins the word to (D29). A row holds the JSON Schema node's name as a link, the concept, one of three marks, "Passes", "Fails" or "Could not be checked" (D31), and every reason with its line. The row of the concept the word is seen from carries "seen from here" (X131). Each mark is a pill with its word and its own shape, and the three differ without color (§5.21). A pass reads "It holds everything this JSON Schema requires, in the form the JSON Schema asks." (RS1). The Explorer works each mark out when the reader opens the page and keeps none, so a change to the word's JSON shows in its mark the next time the page opens. On 2026-12-08 Rover, seen from dog, held one row with "Passes", and tapestry protocol held one "Passes" and two "Fails".
- [ ] The Explorer reads each JSON Schema strictly (D30) and judges everything but graphContext on the word's JSON in the graph, which the json tag node held on 2026-12-08. Each finding becomes one sentence: "The field {path} is missing." (RS2), "The section {name} is missing." (RS3), "{path} must be {value}. It holds {what it holds}." (RS6), "Its word types do not say it is a {kind}." (RS7), or for a finding with no rule "The JSON Schema reports a finding that the Explorer has no sentence for." (RS8) with "Show details" (X33). The line under each reads "The Explorer only reads. It changes no word." (RL6). Under RS6 on the word types, where the check is against the JSON Schema of the concept **word**, the line reads "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it." (RL2), where the Explorer can tell that the instance's JSON Schema of the concept **word** is older than firmware's, and RL6 where it cannot (D57). The architecture of this story says how the Explorer tells. On 2026-12-08 concept graph for the concept of dogs failed the JSON Schema of the concept **graph** with "The field graph.graphType is missing."
- [ ] Where a JSON Schema requires graphContext, which only building adds, the Explorer looks for it in the Tapestry JSON in the Tapestry LMDB (D33). With no Tapestry JSON the word gets "Fails" with "graphContext is missing. Building a word writes its Tapestry JSON and adds graphContext. No build has run on this word." (RS4) when the node carries no build date. When a build ran and the Tapestry LMDB holds no Tapestry JSON for the word now, the reason reads "graphContext is missing. Building a word writes its Tapestry JSON and adds graphContext. A build ran on this word on {date}, and the Tapestry LMDB holds no Tapestry JSON for it now." (RS5), with the date as "16 Nov 2026". Each carries "The Explorer only reads. An instance's owner builds words from the Dashboard." (RL1). On 2026-12-08 no word had a Tapestry JSON, so every word that the graph joined to the concept **word** and that held JSON failed it this way.
- [ ] A word that holds no JSON document gets "Could not be checked" with "This word holds no JSON document." (RS9) and "This is not a fault in the word. The Explorer had nothing it could check." (RL3). A word whose JSON the Explorer cannot read gets "The Explorer cannot read its JSON." (RS10) and "The Explorer could not check this word. Advanced shows its JSON as stored." (RL4). A JSON Schema the Explorer cannot use gives "The Explorer cannot use this JSON Schema." (RS11) and "The fault is in the JSON Schema. The Explorer can check no word against it." (RL5). This rule comes before the graphContext rule, so a word with no JSON document never reads RS4 or RS5. On 2026-12-08 each of the 22 records of a relationship read RS9.
- [ ] The card "Which concepts it belongs to" (X134) holds one row for each concept the graph joins the word to: "An element of the concept **{concept}**. Directly in: {sets}." (X135), each set a link, or "An element of the concept **{concept}**." (L19) where no read gives that concept's sets. Then "Word types, from this word's own JSON" (X136) shows the word types as stored, and "Its word types also name {names}. The graph joins this word to none of them." (X137), or its one-name form, follows when they name more than the graph does. The graph decides what a word belongs to (D29). On 2026-12-08 the concept header physics glossary entry belonged to the concepts concept header and word.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The page first reads under "Reading {name}…" (X85) while the top bar stays. Until a mark arrives its place reads "Checking…" (X104), and a mark that has not arrived never reads "Could not be checked". If the marks fail, "Validation nodes" holds "The Explorer could not work out the marks." (X36) with "Try again", and "Try again" repeats that read alone.

**Dependencies:** Story 3 must ship first because a word opens from a concept's Elements table, which story 3 builds.

**Notes for engineering:** Design: P7, the head of B10 and its cards "Validation nodes" and "Which concepts it belongs to", and the rules of a mark in the section "The three tiers of a word's page"; screens R3-Rover, R3-WordFails, R3-WordMixed, R3-Marks, R3-LoadingWord and R3-DarkWordFails. In this story a word opens from a concept's Elements table and is seen from that concept. The switch "Seen from" (X124), the line X125 and the other ways in, with no route, come with story 9 (B11). The owner kept the label "Seen from" (D57, design call 1), so the tag reads "seen from here" (X131). Every list takes everyone's point of view on every visit (D57). Rows of "Validation nodes" follow the order of the switch (B11). The Explorer shows one sentence for each finding, in the order the check returns them, with the graphContext reason first. The word types findings that go with a "must contain" finding fold into one RS7 sentence, and a finding that says only that the JSON must match a "then" branch never shows alone (words file §4.2). RS6 and RS7 each have a second form, and the words file says when each serves (design call 81). A case of the second form of RS6, inferred from reads of 2026-12-08: "word.wordTypes must be the one value “conceptHeader”. It holds a list: “word” and “conceptHeader”." for the concept header of **physics glossary entry**, against the JSON Schema of the concept **word**. A line that serves several reasons of one row shows once, under the last of them. "Show details" opens the product's own words in mono. The marks follow the owner's answers, which the owner kept on 2026-12-11 (D54). They differ from two engineering decision records and from the product's own tools by design. For a word with no Tapestry JSON, the write check answers "waiting", and the product's list of the words that do not fit a concept, with its description of one node, counts the word as fitting. Neither the Explorer nor the tools changes to agree, so the Explorer's marks are not those tools' answers. The product has no check that says a Tapestry JSON is behind, so a pass can rest on a Tapestry JSON built before the word's last change. Which place rule 3 reads once tapestryValue holds JSON, which json tag node it reads when a word has two that differ, and whether it applies the instance's own changes to another author's word stay open (open question 32). "Advanced" judges each place alone with marks of its own (story 18, open questions 14 and 31). On 2026-12-08 the instance held an older JSON Schema of the concept **word**. Each word that the graph joined to the concept **word** and that held JSON failed that JSON Schema for a second reason, about its word types. A reinstall of firmware by the instance's owner clears that reason, and RL2 names the cause and the remedy (D57, design call 20). Once firmware is installed, the product has no control on screen to reinstall it: OPEN.md row `2026-12-11-no-screen-reinstalls-installed-firmware` holds that gap, to settle before this story ships RL2. No line says whether anything is lost (open question 60). What a word is follows the product team's reading of D39 (open questions 10 and 21): an element that holds no JSON document is still a word, marked "Could not be checked". Keeping no mark is the product team's call, which the owner confirmed on 2026-12-11 (D57, design call 21). The marks' forms are design call 18, and reasons built by rule are design call 19. The mark shapes follow §5.21: "Passes" a tint pill with a filled circle, "Fails" a solid pill with a filled diamond, "Could not be checked" a hollow pill with a ring. The page says nothing of who wrote the word (D36). A whole page whose read fails shows the failure panel of P15, which story 27 adds. The fields card and the tier line come with story 5. The tab "Relationships" and the quiet link "Advanced" (X126) come with stories 11 and 17. A node that no concept reaches is not a word (D53), and story 16 gives its page. The page of a JSON Schema node, which each row links to, gains its block in story 12. Story 6 puts the same marks in the Elements table.

---

## Story 5: One word: its fields at its tier

**PRD section(s):** §5.11 (tiers and the fields card); §6 (Rendering tier)
**Persona(s):** The Owner Organizing Their Graph (step 4); The Owner Who Is Not a Developer (steps 2 and 3); The Builder Checking the Graph (step 2)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** A word's page shows the word's fields at "Tier 2, schema-driven" when it passes the JSON Schema of the concept it is seen from, and its name and description at "Tier 1, generic" otherwise, with a quiet tier line that says which tier and why.

**Changed at its planning (2026-12-12, PRD D61):** the fields card reads the word's Tapestry JSON in the Tapestry LMDB alone, as the marks do. A word that has not been built opens at Tier 1, and its Name and Description read "Not set". Tier 2's values are the ones the Tapestry JSON holds, not the graph's. At its architecture the owner chose to show a list value one item under another, and approved X247 for a JSON Schema that names no field. Criteria 2 and 3 below read as D61 changes them. The harness story `tapestry-explorer-read` 6 (Loom A11.5) holds the criteria as built.

**Acceptance criteria:**
- [ ] "Overview" reads, top to bottom: the tier line, the fields card, "Validation nodes" and "Which concepts it belongs to" (B10). The tier line is a quiet row over the fields card that names the tier and its reason. A word that passes the JSON Schema of the concept it is seen from reads "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names" (TL1). A word that fails it reads "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**" (TL2). A word the Explorer could not check reads "Tier 1, generic · name and description, because the Explorer could not check this word" (TL3).
- [ ] At Tier 2 the fields card "Fields" (L1) lists the fields that the JSON Schema names in the section of the concept the word is seen from, each a field name with its value as the graph stores it (B12). On 2026-12-08 Rover, seen from dog, showed Tier 2 with three fields.
- [ ] At Tier 1 the fields card shows "Name" and "Description" (X127), each "Not set" (X83) when missing, or "Names" (X93) for a concept header, then the link "Everything else this word holds is in Advanced." (X128). The description shown is the one in the section of the concept the word is seen from, or the word's own where that section has none. On 2026-12-08 the concept header physics glossary entry, seen from the concept **word**, showed Tier 1 with "Names" and "Fails" under its title.
- [ ] A word whose JSON lacks the section of the concept it is seen from shows "This word's JSON holds no section named {concept key}, so no field of the concept **{concept}** shows here." (X129) in the fields card, and its mark follows the rules of story 4 (B33). An element of a concept with no JSON Schema opens at "Tier 1, generic · name and description, because the concept **{concept}** has no JSON Schema" (TL4). Its card "Validation nodes" lists the JSON Schemas of the other concepts the graph joins it to, or reads "Nothing checks this word." (X133).
- [ ] No word's page opens at "Tier 3, custom" (T28), and no page shows the tier lines TL8 and TL9 or the buttons "Show Tier 2" and "Show Tier 3" (§5.11). The tier line stands as a row of its own on every word's page.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While the mark for the concept the word is seen from has not arrived, the tier line reads "Working out which view to show…" (TL6), and the fields card shows name and description over still skeleton rows. If the check does not run, the tier line reads "Tier 1, generic · the check did not run" (TL7), the page stays on name and description, and "Validation nodes" holds X36 with "Try again".

**Dependencies:** Story 4 must ship first because the mark for the concept the word is seen from decides the tier.

**Notes for engineering:** Design: B10 and the section "The three tiers of a word's page", with B33; screens R3-Rover, R3-NarrowRover, R3-DarkRover, R3-WordFails, R3-WordNoSchema, R3-PhysicsOutside (the reading state TL6) and R3-Marks. The tier follows the owner's brief: "Tier 2, schema-driven" is "Used when the word has a schema and passes it", and "Tier 1, generic" "Works for every word". The fall to Tier 1 for a word that fails or could not be checked is design call 8, and it also sends a reader who does not read JSON to "Advanced". The tier line TL6 in criterion 6 shows because the Explorer works a mark out when the page opens and keeps none (D57). The switch of story 9 can change the tier, because one word can pass seen from one concept and fail seen from another. In TL2 "this word" can name the role where the word is a part of a concept, as in "because this concept header fails the JSON Schema of the concept **word**" (words file §4.4). The link X128 opens "Advanced", which story 17 builds. Text read from the graph shows as stored. A field value that holds a link by key ("tapestry:" followed by a tapestryKey) becomes a link in story 10, with the captions X142 to X145 (B12, D35, D40). Inside a tapestry, story 23 adds the caption X241 to a link whose target sits outside the tapestry (B28). TL5 is retired: a node that no concept reaches is not a word (D53), and story 16 gives its page. The block "Part of the concept **{concept}**" (X146) above the tier line comes with story 12. TL8 and TL9 wait for a Tier 3 view, which the product team places in Phase 5 (open question 47). The tier name carries a hint (T26 to T28), which story 26 adds (D57). What a word is follows the product team's reading of D39 (open questions 10 and 21). No concept lacked a JSON Schema on 2026-12-08, so TL4 and X133 serve a declared sample.

---

## Story 6: The failing words of a concept

**PRD section(s):** §5.9 (the marks in the Elements table)
**Persona(s):** The Builder Checking the Graph (steps 2 and 3)
**Block:** Read the graph, end to end
**Suggested epic-slug:** `tapestry-explorer-read`

**Description:** A concept's Elements table carries each word's mark against the concept's JSON Schema, with a filter by mark, so a reader sees which words of a concept fail without opening each (D26).

**Changed by PRD D59 (2026-12-11):** each mark follows story 4's rules as D59 changed them: it reads the word's Tapestry JSON in the Tapestry LMDB alone. The facts of 2026-12-08 below were marks under the rules before D59. The harness story `tapestry-explorer-read` 5 built the marks and their reasons for reuse here.

**Acceptance criteria:**
- [ ] "Elements" gains the caption "The words that belong to the concept **{concept}**, each with the result of its check." (CP3) and the third heading "Checked against the JSON Schema of **{concept}**" (X102), which holds the mark that this concept's JSON Schema gives each word. On 2026-12-08 the one row of dog, Rover, read "Passes", and all eleven rows of custom nip read "Passes".
- [ ] A "Fails" cell shows its first reason under the mark, then "and 1 more reason" or "and {n} more reasons" (X106) when it has more, and carries no line. A "Could not be checked" cell shows its reason and its line. A "Passes" cell shows no reason until the reader opens the row. Opening a row shows every reason, and "It holds everything this JSON Schema requires, in the form the JSON Schema asks." (RS1) for a pass.
- [ ] A reader walks journey 5: on the Concepts table the name "graph", then the tab "Elements", then the choice "Fails" list the words that fail the JSON Schema of the concept **graph**. Opening one of them shows its word page, where the row of "Validation nodes" that carries "seen from here" (X131) holds the same mark and the same first reason as the table's row (D26, B7).
- [ ] The filter choices read "All {n}", "Passes {n}", "Fails {n}" and "Could not be checked {n}" (X103), and each count covers every element of the concept. Choosing one lists only its rows, and the address carries the choice, so opening it again shows the same rows (B24). The marks column carries a sort button (X78) like every other column. Its first press orders the rows Fails, then Could not be checked, then Passes, and the button reads "Fails first". The next press reverses the order, and the button reads "Passes first" (X243). Within each mark the rows keep name order, and a row with no mark comes last either way (D56). The address carries the sort.
- [ ] While the Explorer works the marks out, a cell with no mark yet reads "Checking…", the caption reads "Checking {n} words…" (X111), and the filter reads "All {n}" and "Checked {m} of {n}" (X104). The three mark choices and the sort on the marks column cannot be used yet, and each carries "You can use this when the Explorer has checked every element." (X105). A cell never reads "Could not be checked" for a mark that has not arrived.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. If the marks fail, the rows stay, and each cell whose mark did not arrive reads "No mark" (X39). A strip over the table reads "The Explorer could not work out the marks." (X36) with "The rows are complete. Only the marks are missing." (X37), or with "The checks did not finish. {m} of {n} elements have no mark." (X38) when some marks arrived, and "Try again". The three mark choices then show no count and cannot be used (X105), and the sort on the marks column stays usable. A concept with no JSON Schema has no marks column and no mark filter, and shows "The concept **{concept}** has no JSON Schema, so nothing checks its elements from here." (X110).

**Dependencies:** Stories 3 and 4 must ship first because the marks stand in the Elements table of story 3 and follow the rules of a mark that story 4 sets.

**Notes for engineering:** Design: B7 with its marks, and B34; screens R3-DogElements, R3-CustomNipElements, R3-GraphElementsFailing, R3-ElementsChecking, R3-FailurePart, R3-DarkFailurePart and R3-States. A column of marks with a filter by mark is the product team's way to meet D26 (design call 3), which the owner confirmed on 2026-12-11 (D57). Each mark follows the rules of story 4 for this concept's JSON Schema. The Explorer works the marks out when the page opens and keeps none (D57, design call 21), so the counts of the three mark choices show only once every element is checked. Every list takes everyone's point of view on every visit (D57). The tag "seen from here" (X131) in criterion 3 follows the label "Seen from", which the owner kept (D57). The marks differ from the product's own tools by the owner's decision (D54). On 2026-12-08 every word that the graph joined to the concept **word** and that held JSON failed that concept's JSON Schema with RS4 or RS5 and RL1, and again on its word types with RL2, so the Elements table of the concept **word** shows those reasons. The owner changed the words of RL2 on 2026-12-11, and this table shows the new line where story 4 shows it (D57, design call 20). The order of the marks in that sort and the words of its button are the owner's (D56). One press puts every word that needs a look at the top, and "Could not be checked" stays in the middle both ways. The button reads "Sort" (X78) until pressed, then "Fails first" or "Passes first" (X243), and its accessible name follows AN3, as in "Sort by Checked against the JSON Schema of dog, Fails first". A row with no mark (X39), after the marks fail, has nothing to sort on, so it comes last either way. While the marks arrive the reader cannot press the sort (X105). An address that already carries it keeps the rows as a sort whose column still reads keeps them, under X77, until every element is checked (B34). No screen draws the column sorted. A set's own Elements table (story 12) sorts its marks column the same way. On the canvas, R3-GraphElementsFailing draws the Elements table of the concept **graph** with "Fails 279" pressed, on its last page, and its filter counts are inferred. Journey 5 there stands one press for three, and it ends on the word page of tapestry protocol (R3-WordMixed). R3-ElementsChecking draws the concept **physics glossary entry** at "Checked 12 of 55": the 55 is its real count of elements on 2026-12-08, and the 12 is a sample. No concept lacked a JSON Schema on 2026-12-08, so X110 serves a declared sample (B33). The hints on the three mark choices come with story 26, and the list panel's head "dog · Elements · Fails" (X191) comes with story 25. A set's own Elements table, with no mark filter, comes with story 12.

---

## Block 2: Follow how it connects
*Suggested epic-slug: `tapestry-explorer-connections`*

Block 1 reads the Concepts table, one concept and one word. Block 2 lets a reader move from one thing to the next and keep their place. Every screen gets an address that carries the route, the trail goes back along that route, and "Copy link" (X13) shares it. A tapestryKey alone opens its node. A word shows from each concept the graph joins it to, follows the links by key it holds, and lists its relationships. Each part of a concept and each relationship opens on a page of its own. The demo after Block 2 walks design guide Journey 1 to its fifth step: open the concept custom nip, open Decentralized Lists from its Elements, switch "Seen from" (W2) to written content, and open the JSON Schema node in that concept's row of "Validation nodes" (X130). The address that "Copy link" gives on that page, opened in a new window, opens the same page with the same trail. Rover's short address opens Rover with the trail "Whole graph › Concepts › dog › Elements › Rover".

---

## Story 7: Addresses that carry the route, the trail, and "Copy link"

**PRD section(s):** §5.4 (the trail, addresses, "Copy link"); §6 (A reader's visit)
**Persona(s):** The Owner Organizing Their Graph; The Builder Checking the Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** Every screen gets its own address that carries the route, the trail shows that route and goes back along it, and "Copy link" (X13) shares a screen so that it opens again with the same trail.

**Acceptance criteria:**
- [ ] On the concept dog, whose trail reads "Whole graph › Concepts › dog" (B13), choosing the tab Elements changes no step (rule g). Opening Rover from the Elements table makes the trail read "Whole graph › Concepts › dog › Elements › Rover" (rule b). Choosing the step dog in that trail opens dog's overview and drops the later steps (rule a). Opening Rover's validation node from the card "Validation nodes" (X130) adds one new step, "JSON schema … concept of dogs", although dog's Core nodes table also lists that node (rule i).
- [ ] The trail is a navigation landmark named "Where you are" (X12), and a screen reader skips its separators. Each step but the last is a link, and the last step is the page in view. A trail of more than six steps shows its first two steps and its last three, with the button "… {n} more" (X17) between them. Pressing that button shows the hidden steps in its place, and the trail stays whole until another page opens (rule e).
- [ ] A step whose name runs past 32 characters reads cut in the middle, in whole words (B13): at most 14 characters from its start, then " … ", then at most 16 from its end. "superset for the concept of physics manuscripts" reads "superset for … manuscripts". A cut step that is a link keeps the whole name as its accessible name, and the page's main heading shows the whole name. A concept header opened as a word from its concept's Core nodes table reads its concept's name twice, as in "Whole graph › Concepts › tag › Core nodes › tag".
- [ ] An address that carries no route opens its page with a trail built from where the thing sits (rule f, D9). A concept reads "Whole graph › Concepts › {concept}". An element of one concept reads "Whole graph › Concepts › {concept} › Elements › {word}", as "Whole graph › Concepts › dog › Elements › Rover". A set or a superset reads "Whole graph › Concepts › {concept} › Sets › {set}", through the concept it is a set of. A property reads "Whole graph › Concepts › {concept} › Properties › {property}", through the concept it is a property of. A JSON Schema node, a primary property, a concept header opened as a word or another core node reads "Whole graph › Concepts › {concept} › Core nodes › {node}", through its concept.
- [ ] Pressing "Copy link" (X13) beside the trail puts the screen's address on the clipboard, and the button reads "Copied" (X14) for two seconds. When the browser refuses, "Could not copy. Select the text and copy it yourself." (X15) stands beside the button. That address, opened in a new window, opens the same page and tab, the same table filter text, filter choice, sort and page number, and the same trail (B24, D9). The browser's Back returns to the address before, trail included, and a change of tab adds a history entry.
- [ ] An address keeps a route of more than twelve steps as its first two steps and its last ten, and the trail shows "… earlier steps not kept" (X18) in place of the steps it did not keep. On opening a kept address, a step whose node the graph no longer holds drops, and X18 stands in its place.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. A trail step whose name has not arrived shows its key cut to 8 characters, and the key stays when the Explorer cannot read the name.

**Dependencies:** Stories 3 and 5 must ship first, because the trail runs through a concept's tables and a word's page, and rule (i) needs the card "Validation nodes" that story 4 builds and story 5 completes.

**Notes for engineering:**
- B13's nine rules settle the trail cases that D9 sent to a design round. They are design call 7, and the owner confirmed them on 2026-12-11 (D57). The middle cut is design call 91, which the owner kept too (D57). The press of "… {n} more" (X17) is design call 88. A concept header's name read twice is design call 95. What the address carries, and the limit of twelve steps, are design call 52. R3-TrailRules draws each rule as a strip of the real context row.
- The spelling of the address forms on R3-Addresses (B24) is a design proposal. Engineering sets the final spelling, and what each form carries binds. A node step of the route is its tapestryKey. A table step is one short word: concepts, nodes, elements, sets, properties, core, relationships, pictures.
- Story 4 already puts the concept a word is seen from in the word's address, and the switch of story 9 changes it. Later stories add to what the address carries: "Advanced" (X126) and its tab (story 17), the words of a search (story 19), the graph in view (story 20) and which picture (story 24). The address leaves out the two panels, an open hint, the terms panel, an opened row, the viewer of "Advanced" and a picture's zoom, position and selection.
- Rule (c) comes with the list panel (story 25), rule (d) with the switch (story 9) and rule (h) with "Advanced" (story 17). The rows of rule (f) for a relationship (story 13), a word of no concept and a node that is not a word (stories 15 and 16) and the results page (story 19) come with those pages. A change of the graph in view starts a new trail (story 20).
- In this block the graph in view is always the whole graph, so the first step reads "Whole graph" (X8). Inside a tapestry it reads the tapestry's name.
- For a word that several concepts reach, rule (f) runs through the concept B11 picks. Story 9 builds that order, which the owner confirmed on 2026-12-11 (D57).
- A name in the trail opens what B25 gives: a concept's name opens its overview. The narrow window shows the first step and the last two, with "… {n} more" (X17) between them (5.20), and story 28 checks it.

---

## Story 8: Opening a node from its tapestryKey, and Not found

**PRD section(s):** §5.4 (opening a node by its key, the not-found page); §6 (Node)
**Persona(s):** The Builder Checking the Graph; The Owner Organizing Their Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** A short address made from a node's tapestryKey alone opens that node's page with no route, and an address whose node this graph does not hold opens the not-found page.

**Acceptance criteria:**
- [ ] Rover's short address, made of the instance's web address, the Explorer's path for a node and Rover's tapestryKey (B16), opens Rover's page with no route and the trail "Whole graph › Concepts › dog › Elements › Rover" (B13 rule f). The short address of a set, a property or a JSON Schema node opens that node's page with the trail that rule (f) gives it.
- [ ] A reader signed in as neither the instance's owner nor an admin who opens a short address sees the refusal (P13), with no name of the node the address asked for. A reader who is signed out sees "This address opens the same page after you sign in." (X27) and "Sign in" (X28), and after signing in as the instance's owner or an admin the same node opens (B2).
- [ ] A short address whose tapestryKey names no node in this graph opens the not-found page (P14): the frame, then one card with "No node in this graph has this tapestryKey." (X49), "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only." (X50) with the key the address named, and "Check the key, or search by name." (X51) with the links "Search the whole graph" and "Go to Concepts" (X51). The page has no kind line, and its trail reads "Whole graph" (X8). "Go to Concepts" opens the Concepts table of the whole graph.
- [ ] A kept address of a page whose own node the graph no longer holds opens the not-found page, with that node's key in X50 (B24).
- [ ] An address the Explorer cannot read opens the node it names with no route and the trail of rule (f). When the Explorer cannot find a node in it, the address opens the not-found page (B24).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While the Explorer reads the node a short address names, the page shows its skeleton under "Reading {name}…" (X85), and the top bar and the context row stay. The not-found page is the whole page's state with nothing to show.

**Dependencies:** Story 7 must ship first, because a short address opens with no route and needs the trail that rule (f) builds.

**Notes for engineering:**
- The form of the link is the instance's web address, then the Explorer's path for a node, then the node's tapestryKey (B16). The spelling in B24 is a proposal, and engineering sets it. An agent or a tool that holds a tapestryKey writes this link with no other read, hands it to a person and opens no page itself (D18, D24).
- The product team added that the first version says what this link looks like and where an agent or a tool reads the form. The owner kept design call 54 on 2026-12-11 (D57), and no place is named yet (open question 7). The must-ship line on opening a node from its tapestryKey waits on that answer.
- "Address of this node" (X199) with "Copy link" (X13) and the line X200 come with "Advanced" (story 17). A pasted tapestryKey in search, with "Open the node with this tapestryKey" (X55), comes with story 19. A short address whose node sits outside a tapestry in view follows B28 (story 23).
- "Search the whole graph" (X51) on the not-found page puts the cursor in the search box of the context row, with nothing typed, and the page, its address and its trail stay (D56). The search box arrives with story 19, which makes the press work. Until then this story's planning settles how the page shows the link, as story 3's planning did for the tapestry names that story 12 makes links.
- A word opened by its short address opens seen from the first concept in its switch's order (B11). Story 9 builds that order (D57).
- A short address opens any node the graph holds, whoever wrote it, with no mark of its author (D2). A node with no signed record behind it opens like any other (7.1). The Explorer reads the graph in Neo4j and reads no relay. Every list takes everyone's point of view on every visit (D57). The whole-page failure (P15) is story 27.

**Changed at its planning (2026-12-12, PRD D62):** the tapestry skill that admin agents read says the link's form, and the graph operations catalog says it for tools, so the must-ship line no longer waits on open question 7. "Search the whole graph" stays off the not-found page until story 19 brings the search box. An address with marks around a node's key, capital letters or more path after it opens that node when one tapestryKey stands after the Explorer's path for a node, and the not-found page otherwise.

---

## Story 9: "Seen from"

**PRD section(s):** §5.12; §6 (A reader's visit: the concept a word is seen from)
**Persona(s):** The Owner Organizing Their Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** A word opened from a concept stays inside that concept, and the switch "Seen from" (W2) shows it from each other concept the graph joins it to, each with its own section, JSON Schema and mark.

**Acceptance criteria:**
- [ ] A word that the graph joins to one concept shows the line "Seen from the concept **{concept}**. The graph joins this word to no other concept." (X125) in place of the switch. On 2026-12-08 the graph joined Rover to the concept dog alone, so Rover's page shows that line with dog.
- [ ] A word that the graph joins to several concepts carries the switch, a menu button labeled "Seen from: {concept}" (X124), and the whole of X124 is its accessible name. Its menu lists only the concepts the graph joins the word to (D29), the most specific first: a concept that sits under another comes before it, and a word with several chains lists the chains by the name of their most specific concept. The menu offers the concept word only where the graph joins the two. Esc closes the open menu.
- [ ] A word opened from a concept's Elements table opens seen from that concept, whatever more specific concept also reaches it. Decentralized Lists, opened from the Elements of the concept custom nip, opens seen from custom nip. Its switch offers nostrhub nip, custom nip and written content, as read on 2026-12-08, in an order the product team inferred from the set tree.
- [ ] A word opened with no route opens seen from the first concept in its switch's order (B11), and its trail runs through that concept (B13 rule f). On 2026-12-08, Decentralized Lists opened from its short address opens seen from nostrhub nip, first in the order of criterion 3, with the trail "Whole graph › Concepts › nostrhub nip › Elements › Decentralized Lists".
- [ ] Choosing another concept in the menu changes the section, the JSON Schema and the mark the page shows. A word that passes one of its concepts' JSON Schemas and fails another's moves between the tier lines TL1 and TL2 as the reader switches. The tag "seen from here" (X131) moves to the chosen concept's row in "Validation nodes" (X130). The kind line and the trail stay as they were (B13 rule d). The address changes, and the browser's Back returns to the word seen from the concept before.
- [ ] A step of the trail keeps the concept its word was seen from (B11). Decentralized Lists, opened from the Elements of custom nip and then left for the JSON Schema node in its row of "Validation nodes", shows seen from custom nip again when the reader chooses its step in the trail. A kept address that names a concept the graph no longer joins to the word opens the word by B11's rules, as if the address named no concept: seen from the concept whose table, picture or set the route opened it from, if the graph still joins the word to that concept, and otherwise from the first concept in its switch's order. The Explorer rewrites the address (B24).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. After a change of concept, while the mark for the chosen concept has not arrived, the tier line reads "Working out which view to show…" (TL6), and a mark that has not arrived never reads "Could not be checked" (W3).

**Dependencies:** Stories 4, 5 and 7 must ship first, because the switch changes the mark, the tier and the fields those stories show, and it changes the address that story 7 builds while it leaves the trail alone.

**Notes for engineering:**
- The label "Seen from" stands where the owner's brief says "Embedded in" (D57, design call 1). As drawn, a word opened with no route opens seen from its most specific concept. The owner kept the most specific concept over the concept word (D57, design call 11). The switch changes no step of the trail (design call 38). The owner confirmed all three on 2026-12-11 (D57).
- B11 says a step keeps the concept its word was seen from, and B24's route holds a node step as its tapestryKey alone. So the sources leave open whether a step keeps a concept the reader chose on the switch before moving on, as on Journey 1 after the switch to written content. The product team settles it.
- The menu's concepts come from the graph alone (D29). Every list takes everyone's point of view on every visit (D57). The word types in the word's own JSON add no concept to the menu, and the note X137 on the card "Which concepts it belongs to" (story 4) says where the two differ.
- The Explorer works the marks out when the reader opens the page and keeps none (7.3, D57). The card "Validation nodes" holds one mark for each JSON Schema of the concepts the graph joins the word to (5.11).
- Later stories add more ways in. A set's page (story 12) opens a word seen from the concept that set belongs to. The list panel (story 25) and a concept's pictures (story 24) open a word seen from that concept. A link by key (story 10), a Nodes table row (story 14) and a search result (story 19) open a word with no route.
- Inside a tapestry the switch lists every concept the graph joins the word to. A concept the tapestry does not hold comes last with "outside {tapestry}" (X68), and choosing it follows B28 (story 23, D57). The hint on "Seen from" (T19) comes with story 26.
- On a part of a concept the kind line names the concept the node is a part of, and the switch names the concept it is seen from (B25, story 12). A node that no concept reaches is not a word, and its page has no switch (D53, story 16).

---

## Story 10: Links by key in a word

**PRD section(s):** §5.11 (field values and links by key); §6 (Link by key)
**Persona(s):** The Owner Organizing Their Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** The Explorer follows the links by key that a word already holds, so a value shows its target's name, a link in text shows its own words, and each opens its target.

**Acceptance criteria:**
- [ ] A link by key that is the value of a field shows its target's name as a link, and pressing it opens the target's page (D35, B12). As read on 2026-12-08, a word of the concept physics manuscript holds a link in its field glossaryTerms that names Observer, an element of the concept physics glossary entry. The field shows Observer as a link, with no caption, and pressing it opens Observer.
- [ ] A link by key inside text shows the link's own words as the link (D40). Pointing at it or moving focus to it shows the target's name in a hint. Its accessible name is "{words}: {name}" (AN9), as in "World: The Loop Count". Where the link's words equal the target's name, capitals aside, the accessible name is the words alone.
- [ ] A link whose target the graph does not hold shows as plain text with the caption "Names a node this graph does not hold." (X144). In text the plain text is the link's own words, and for a value it is the key cut to 8 characters. X144 shows only when the graph answered and holds no such node.
- [ ] In a field whose property takes its values from a concept through an ENUMERATES relationship from that concept's superset, a value that is no link carries "Plain text. It links to no element of the concept **{concept}**." (X142). A link to a node outside that concept carries "This node is not an element of the concept **{concept}**." (X143). A link to an element of that concept carries no caption. X142 applies only where ENUMERATES runs from a superset to the field's property.
- [ ] A caption leaves the word's marks and its tier as the check gives them (design call 23).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While a target's name has not arrived, the link reads "{8 characters}… reading the name…" (X145) and never shows X144. When the Explorer cannot read the name, the link stays a link and reads "name not read" (X41), and a strip over the card reads "The Explorer could not read {name}." (X43) with "Try again" (X33).

**Dependencies:** Stories 5 and 7 must ship first, because links stand among the field values that story 5 shows, and opening a target adds to the trail that story 7 builds.

**Notes for engineering:**
- A link by key is the text "tapestry:" followed by a tapestryKey, inside a word's JSON (B12). The first version follows such links, and making them waits for Phase 2 (D35). A tapestryKey never changes, so a link still finds a node that moved.
- R3-WordLinkValues draws links as values, and R3-WordLinksText draws links in text in a description, a motivation and a summary. On R3-WordLinksText and R3-WordLinkValues the mark and the tier are samples, and the dead link "outcome counting" on R3-WordLinksText is a declared sample. The words file's AN9 exception gives a real case: the link "the canonical-measure principle" opens "The canonical-measure principle" and reads its words once. The sources give no stored form for a link's own words beyond "tapestry:" and a tapestryKey.
- A page shows each shape of ENUMERATES as the graph holds it, as the owner confirmed (D57, design call 47). No screen draws X143 (design call 94). Inside a tapestry, a link whose target sits outside it carries "outside {tapestry}" (X241), and opening it follows B28 (story 23, D57).
- B11 counts a link in another word as no route for "Seen from", so a target word opens seen from the first concept of its switch's order (story 9). The most specific concept comes first (D57). B13 rule (f) leaves a link out of the moves that start a new trail, so by rule (b) the target adds a step to the trail. The product team confirms this reading if engineering reads the two rules otherwise.
- The Explorer reads a value that takes its values from a concept from everyone's point of view (§6, States and lifecycle). The graph rule on values that come from a concept judges from the instance owner's point of view, so the two can differ for a value that names another author's element (7.2, open question 6).

---

## Story 11: A word's Relationships tab

**PRD section(s):** §5.13
**Persona(s):** The Owner Organizing Their Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** A word's tab "Relationships" lists the relationships that start or end at the word, with the node at the other end of each one step away.

**Acceptance criteria:**
- [ ] Every word's page carries the tab "Relationships" (X126), the pages of a concept's parts included. The tab opens with the caption "The relationships that start or end at this word." (CP8) and two tables, "From this word" and "To this word", each with the headings "Relationship type", "The other node" and "Its kind" (X138) and 25 rows to a page (B4). As read on 2026-12-08, Rover's tab holds one HAS_ELEMENT row under "To this word", with the total "1 relationship" (L20).
- [ ] The tab leaves out the HAS_TAG rows that join the word to its tag nodes. One line under the tables counts them: "This word has {n} tag nodes. Advanced lists them." or "This word has 1 tag node. Advanced lists it." (X139). On 2026-12-08 Rover held four tag nodes, so its line reads with 4.
- [ ] The tab leaves out the AUTHORS rows too (D36). Where the graph holds an AUTHORS relationship to the word, "Advanced also shows its author on record." (X140) follows X139.
- [ ] The tab lists every other relationship type, as the graph stores it, in mono capitals. A type filter narrows the rows by type, with one button for each type and its count, as on a concept's Relationships table (B8). As R3-RoverRelationships draws it, the word's tab opens with every type on, HAS_ELEMENT included. Each node under "The other node" is a link that opens that node's page (B25).
- [ ] With no row in either table the tab shows "Apart from its tag nodes, no relationship starts or ends at this word." (X141). With rows in one table only, the other table's card reads "No relationship starts at this word." under "From this word" or "No relationship ends at this word." under "To this word" (L21), as Rover's "From this word" does.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Each table reads and fails as a table does: skeleton rows under "Reading {name}…" (X85) while it reads, and "The Explorer could not read {name}." (X43) with "Try again" (X33) when its read fails.

**Dependencies:** Story 5 must ship first, because the tab sits on the word's page that story 5 completes.

**Notes for engineering:**
- Leaving out the HAS_TAG and AUTHORS rows is the product team's call, which the owner confirmed on 2026-12-11 (D57, design call 45). The other option lists them as a last group that opens closed. A word's author shows in "Advanced" alone (D36), which story 17 builds.
- The type in "Relationship type" opens the relationship's page, which story 13 adds (B25).
- The words file gives the heading "Its kind" and no values for that column. R3-RoverRelationships draws one row. A builder who needs a word that the words file lacks gets it from the product team.
- B8's type filter opens a concept's table with every type on except HAS_ELEMENT. R3-RoverRelationships draws Rover's tab with its HAS_ELEMENT row in view, so the word's tab opens with every type on. The product team confirms this reading.
- The tab lists every relationship the graph holds at the word, whoever wrote the node at the other end, with no mark of its author (D2). Every list takes everyone's point of view on every visit (D57). A node that is not a word has a Relationships tab of its own kind (story 15).

---

## Story 12: A set, a property, a JSON Schema node and a graph node

**PRD section(s):** §5.14; §6 (Relationships: ENUMERATES as the graph holds it)
**Persona(s):** The Owner Organizing Their Graph; The Builder Checking the Graph
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** Each part of a concept opens as the word it is, with one block that says what this part adds, and a property's page says where its values come from.

**Acceptance criteria:**
- [ ] A set, a superset, a property, a JSON Schema node and a graph node each open the word page, seen from the concept of its kind, with one block above the tier line titled "Part of the concept **{concept}**" (X146). The kind line names the concept the node is a part of (K8 to K17), as "Word · superset of **{concept}** · the set that holds every element of the concept" (K9), and the switch names the concept the word is seen from (B25). As read on 2026-12-08, the property reportsTo of the concept grok bot has the trail "Whole graph › Concepts › grok bot › Properties › reportsTo" and shows seen from the concept property.
- [ ] A set or a superset shows the labels "Sits inside", "Sets inside it" and "Elements directly in it" (X147). "Sits inside" lists every parent set as a link, or reads "No set" (X148). "Sets inside it" lists the first twelve in name order, each a link, then "and {n} more" (X82), or reads "No set" (X148) when the set holds no set. "Elements directly in it" is a table, as the Elements table with no mark filter, checked against the JSON Schema of the set's concept. Under the table "{n} more elements sit in the sets inside it." (X149) stands when the sets inside it hold more. An element opened from this table opens seen from the concept the set belongs to (B11).
- [ ] A property shows "Field name", "JSON type", "Required", "Title", "Description", "Parent property" and "Takes its values from" (X150), and "Parent property" is a link. Where an ENUMERATES relationship runs from a superset to the property, "Takes its values from" holds the concept as a link, the sentence "{property} is set to take its values from the concept **{concept}**." (RT1), the link "Open its elements" (X151), the first twelve elements of that concept in name order as links, then "and {n} more" (X82), and the ENUMERATES relationship as a link. With none it reads "No ENUMERATES relationship ends at this property, so it takes any value of its type." (X152). The page offers no control to delete or connect an ENUMERATES relationship. On 2026-12-08 reportsTo took its values from the concept grok bot, and the primary property of dog showed X152.
- [ ] A JSON Schema node shows a card with "JSON Schema of" and the concept as a link, the summary "In the section {concept key}, it requires {n} fields: {names}. It names {m} more: {names}." (RT13), and "Words it checks · {n}" (X153) as a link to the concept's Elements. Under the card the table "Fields it names" (X153) has the headings "Field name", "JSON type", "Required" and "Has a property node" (X154), and the last reads "Yes" with a link to the property node, or "No" (B17). On 2026-12-08 the JSON Schema node of dog read "In the section dog, it requires 2 fields: slug and name. It names 1 more: breed.", with the total "3 fields" (L20).
- [ ] Where an ENUMERATES relationship runs from a superset to a JSON Schema node, the card adds "An ENUMERATES relationship runs from the superset of the concept **{B}** to the JSON Schema of the concept **{A}**." (RT2) and two lists side by side, "Fixed list in this JSON Schema · {n} values" and "Elements of the concept **{B}** · {m}" (X155). No sentence says that one list takes its values from the other. On 2026-12-08 the JSON Schema of dog listed 2 values beside 1 element of the concept dog breed, and the JSON Schema of relationship listed 14 beside 19 elements of the concept relationship type.
- [ ] A concept graph, a core nodes graph or a property tree graph shows its role sentence (RT10, RT11 or RT9), then "It lists {n} nodes and {m} relationships." (X156). On 2026-12-08 the core nodes graph of dog listed 8 nodes and 7 relationships. A concept header opened as a word has no block title and carries "Open the concept **{concept}**" (X158), which opens that concept's overview. A tapestry opened as a word reads "Word · a tapestry" (K18), has no block title and carries "Read this tapestry as the graph in view" (X157).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. A set's elements and a property's values read and fail as a table does. With nothing to show a set reads "No element is directly in this set yet." (X109), and a property reads X152.

**Dependencies:** Stories 3 and 5 must ship first, because these nodes are listed in a concept's tables (story 3) and open on the word page that story 5 completes. The marks of story 6, the trail of story 7 and the switch of story 9 ship earlier in the queue, and these pages use all three.

**Notes for engineering:**
- Opening these parts as words is design call 36, which the owner confirmed on 2026-12-11 (D57). The switch on these pages reads "Seen from" (D57, design call 1). Every list and count on these pages reads from everyone's point of view (D57). The marks in a set's table follow D54 and D57, as in story 6. Each shape of ENUMERATES shows as the graph holds it (D57, design call 47). No screen draws a property whose ENUMERATES starts at an ordinary set (open question 62). Whether a property takes its values from an ordinary set in Phase 2 is open question 42.
- A graph operation writes ENUMERATES from the superset of the source concept to the property and refuses an ordinary set as the source. Firmware writes the second shape, to a JSON Schema node, for five of its own cases, and the graph operations do not read it. An older part of the product writes the source's elements into the JSON Schema as a fixed list, and that list falls behind (§6).
- The Explorer builds RT1, RT2 and RT13 by rule and shows none where no simple rule gives a true one (D46). In TL2 the words "this word" can name the node's role, as in "because this concept header fails the JSON Schema of the concept **word**".
- The fields card of a JSON Schema node shows its own section, such as jsonSchema. Every "No" under "Has a property node" (X154) on R3-SchemaEnumerated and R3-SchemaWrittenContent is a declared sample, and the canvas inferred some marks where the product team did not check the word (5.14).
- Each of these pages carries the switch (story 9), "Validation nodes" (story 4), the tab "Relationships" (story 11) and "Advanced" (story 17) as those stories ship. Opened with no route, a part's trail runs through the concept it is a part of (B13 rule f, story 7).
- "Read this tapestry as the graph in view" (X157) makes the tapestry the graph in view, which story 22 builds (P4). The set's table takes its marks from the Elements table of story 6.

---

## Story 13: A relationship's page

**PRD section(s):** §5.15; §6 (Relationship)
**Persona(s):** The Owner Organizing Their Graph (no path step names this page; the owner's brief asks for it, and D4 keeps it)
**Block:** Follow how it connects
**Suggested epic-slug:** `tapestry-explorer-connections`

**Description:** A relationship opens a page of its own with its type, its two ends, any values of its own, a plain sentence where a rule gives one, and a link to the word that records it where one exists.

**Acceptance criteria:**
- [ ] Pressing a relationship type in a Relationships table, on a word's tab or on a concept's table, opens that relationship's page. The page reads "Relationship · a typed link from one node to another" (K20), and its title is the type as the graph stores it, in mono capitals.
- [ ] Under the title stands the plain sentence for the type where a rule gives one (RT1 to RT12), as "{node} is directly in {set}." (RT4) for HAS_ELEMENT. A type with no rule, such as HAS_TAG or REFERENCES, shows no sentence (D46).
- [ ] The card "Relationship" holds the rows "Relationship type", "From" and "To" (X159), and each end is a link to that node's page. The card "Values of its own" (X160) shows the relationship's own values as a field list when it has any. R3-Relationship draws HAS_ELEMENT from the superset of dog to Rover.
- [ ] When a word names the same relationship type and the same two nodes, the row "The word that records it" (X161) links to that word (D44). With no such word the row is absent, and the page says nothing about a record. On 2026-12-08, 22 relationships on the owner's instance had a record, all of one relationship type.
- [ ] The record's own page reads "Word · record of a relationship" (K19). A record that holds no JSON document opens with the tier line "Tier 1, generic · name and description, because the Explorer could not check this word" (TL3), the mark "Could not be checked" (W3), the reason "This word holds no JSON document." (RS9) and the line "This is not a fault in the word. The Explorer had nothing it could check." (RL3). On 2026-12-08 none of the 22 records held a JSON document.
- [ ] The page has no tier line, no switch and no quiet link "Advanced" (X126, B18). Its address holds its type and the tapestryKeys of its two ends (B24). Opened with no route, its trail is the trail of the node it runs from, then "Relationships" and the type (B13 rule f).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While the Explorer reads the record, its row shows one skeleton line. If that read fails, the row reads "Not read" (X40), and a strip over the card reads "The Explorer could not read {name}." (X43) with "Try again" (X33). With no record the row is absent.

**Dependencies:** Stories 3 and 11 must ship first, because a reader presses a relationship type in a concept's Relationships table (story 3) and in a word's Relationships tab (story 11). The address and the trail of story 7 ship earlier in the queue, and this page's address and its trail with no route build on them.

**Notes for engineering:**
- The Explorer finds the record by matching three values the record holds: the type, the node the relationship runs from and the node it runs to (B18, D44).
- A relationship has no tapestryKey, and its page and address follow design call 53. The page has no tier line, where the owner's brief gives a relationship tiers (design call 24). The owner confirmed both on 2026-12-11 (D57).
- No sentence exists for HAS_TAG, FOLLOWS, AUTHORS, CORRESPONDS_TO, REFERENCES or SOURCED_FROM (words file, section 4.5). A tapestry's own list can store a type under another name, and the page shows the graph's type.
- This story makes the type a link to this page in a word's Relationships tab (story 11) and in a concept's Relationships table (story 3). The preview of a relationship comes with the preview panel (story 25).
- The record's page is a word page (stories 4 and 5), and R3-RelationshipRecord draws it. Open question 60 can add a line that says nothing is lost under the reason RS9 in criterion 5. As on any word's page, it says nothing of who wrote the record (D36).

---

## Block 3: Every node, and Advanced
*Suggested epic-slug: `tapestry-explorer-nodes`*

This block reaches the nodes that the concept pages of Blocks 1 and 2 leave out, and it opens the technical detail that the owner's rule keeps one step away: "Plain language first; technical detail one step away." (D19). It adds the Nodes table, a page for each kind of node that is not a word, a page for a concept header with no superset, the page of a node outside every concept, and both tabs of "Advanced". After it, engineering can demo two things. First, every node of the graph is a row of the Nodes table, tag nodes, change entries and person nodes included (D32), and every row opens a page. Second, the Builder's step 3 runs to its end: from a failing word to its raw properties, its tapestryKey and the three places that hold its JSON.

---

## Story 14: The Nodes table

**PRD section(s):** §5.6; §6 (Node, Tag node, Change entry, Person); §7.2
**Persona(s):** The Builder Checking the Graph; The Owner Organizing Their Graph (no path step names the Nodes table: the owner's brief lists it, D4 keeps it and D32 decides that it lists every node)
**Block:** Every node, and Advanced
**Suggested epic-slug:** `tapestry-explorer-nodes`

**Description:** The tab "Nodes" lists every node the whole graph holds, words and nodes that are not words alike, and narrows the list by stored label.

**Acceptance criteria:**
- [ ] On the whole graph, the tab "Nodes" (X172) shows the head of the Concepts table: the kind line "Graph · everything this instance holds" (K1), the title "Whole graph" and the tabs "Concepts" and "Nodes" (X172). One card follows with the caption "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record." (CP2), the label buttons, the filter box "Filter these nodes by name" (X79), the total line, the table and the pager. The page has its own address, which opens it again with the same filter, sort and page (B24).
- [ ] The headings read "Name", "Kind", "Labels" and "Concepts" (X168). "Kind" holds one of "word", "tag node", "change entry", "person node", "placeholder" or "outside every concept" (X169). A header, a set or an item that no concept reaches reads "outside every concept" (D53). "Labels" shows each stored label as a square tag. "Concepts" shows, for a word, the first two concepts the graph joins it to, then "and {n} more" (X82).
- [ ] With no label pressed, every node the graph holds is a row, whoever wrote it, and no row marks its author (D2, D32). Tag nodes, change entries, person nodes and placeholders stand among the words. On the owner's instance on 2026-12-08 the whole graph held 29,320 nodes, so the first page's total reads "1 to 25 of 29,320" (X72).
- [ ] A node with no name of its own shows a worked-out name with the caption "no name of its own" (X84): "json tag node of {name}", "{type} tag node of {name}", "{operation} · {date}" for a change entry, "person {8 characters}…" and "placeholder for {name}" (W7). A person node's row shows no person's name.
- [ ] Each label button reads "{label} · {meaning} · {count}" (X170), one for each of the twelve stored labels with its plain meaning (B27), as in "NostrEventTag · tag nodes · 19,241" on the owner's instance on 2026-12-08. Pressing one lists the nodes that carry it. Pressing several lists the nodes that carry any of them, and the total reads as in "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange" (X171). With every button released the table lists every node again.
- [ ] The table opens sorted by name, A to Z, and the nodes with no name of their own come last. It sorts on "Name" and on "Labels" and offers no sort by date. The shared rules of B4 hold: the description on request, 25 rows to a page, and a filter that matches names on every page. A word's name opens its word page with no route, seen from the concept that B11 picks (B25).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Here the first read shows "Reading the nodes of this graph…" (X85) over skeleton rows, a failed read shows "The Explorer could not read {name}." (X43) with "Try again" (X33), and a graph in view with no node shows "No nodes yet." and its body (L17).
- [ ] On a graph of more than 50,000 nodes, the table lists the nodes of the labels pressed when together they hold no more than 50,000 (D60). With no label pressed it reads X244, and pressed labels that hold more read X245. A label button whose count is above 50,000 cannot be pressed, and X246 stands under the buttons. On a graph of no more than 50,000 nodes nothing changes.

**Dependencies:** Story 2 must ship first because the Nodes table shares the head and the table rules of the Concepts table (B4). The word page of Block 1 and the switch of story 9 ship earlier in the queue, and a word's row opens that page.

**Notes for engineering:** Design: P2 and B27, with B4 and B25; screens R3-Nodes and R3-NodesLabels. On 2026-12-08 no operation listed every node with its labels, and engineering decides how to give that read (open question 1). The Explorer reads the graph in Neo4j, reads no relay, and lists every author's nodes with no mark (D2). Every list reads from everyone's point of view, the product team's reading of D2, and "Searching as" changes nothing here (D57). A header, a set or an item that no concept reaches is not a word (D53, the owner's answer of 2026-12-10 to open question 10), so the read behind the table has to say, for each such node, whether a concept reaches it. Graph rule 8, `node-has-a-concept`, reads the same thing through the class thread (docs/GRAPH_RULES.md). On 2026-12-08 there were twelve such nodes, and story 16 gives their page. Which other rows read "word" follows the product team's reading of D39, which the owner confirmed (D57). A word with no route opens seen from its most specific concept (D57). A person node shows its public key cut to 8 characters and no name (D57). The owner kept the one filter by label (design call 4), no sort by date (design call 62) and the words of L17 (design call 85) on 2026-12-11 (D57). A list of what changed lately belongs to a later phase (D24), which the product team places in Phase 3 (open question 44). "Preview" (X69) at the end of each row opens the preview panel of story 25. Rows of nodes that are not words open the pages of story 15. Inside a tapestry the table adds the column "In by" (X173) and label buttons with no count (L22): story 22 adds both (B32, design calls 43 and 92). Counts on the owner's instance on 2026-12-08: TapestryNode 29,320, NostrEventTag 19,241, GraphChange 6,190, ListItem 2,933, NostrUser 855, NostrEvent 618, Property 470, Set 181, ListHeader 98, Superset 96, ConceptHeader 92, JSONSchema 92. No saved read lists every node, so the first page of R3-Nodes holds real names that hold no person's name. On R3-NodesLabels the change entry rows are samples, and the total 25,431 is the sum of two label counts.

---

## Story 15: A node that is not a word

**PRD section(s):** §5.16; §6 (Person, Tag node, Change entry)
**Persona(s):** The Builder Checking the Graph; The Owner Organizing Their Graph (no path step names these pages: the owner's brief lists a node that is not a word among the states to draw, D4 keeps it and D32 makes each such node a row of the Nodes table)
**Block:** Every node, and Advanced
**Suggested epic-slug:** `tapestry-explorer-nodes`

**Description:** A tag node, a change entry, a person node and a placeholder each open a page that says in plain words what the node is and what it holds.

**Acceptance criteria:**
- [ ] A tag node's page opens with the kind line "Node · a tag node, which is not a word" (K21) and "This node is not a word. It is one tag of {name}: a type and a value. Nothing checks it." (NW1). A json tag node adds "Its value is the JSON of {name}, kept as text." (NW2). "Overview" holds "Type", "Value" and "Belongs to" (X162). "Value" shows the first 300 characters and "Show all" (X70), and "Belongs to" links to the node the tag belongs to. "Relationships" shows the HAS_TAG relationship to that node.
- [ ] A change entry's page opens with "Node · a change entry, which is not a word" (K22) and "This node is not a word. It records one change made through a graph operation. Nothing checks it." (NW3). "Overview" holds "When", "Who", "Operation", "Nodes it touched" and "What changed" (X163). "Who" reads "the instance's owner", "an admin" or "a caller on this machine" (X164). "Nodes it touched" lists links by key, and a node the graph no longer holds shows its key cut, as plain text, with "no longer in this graph" (X165). "What changed" is a table.
- [ ] A person node's page opens with "Node · a person node, which is not a word" (K23) and "This node is not a word. It stands for one public key. Nothing checks it." (NW4). "Overview" holds "Public key" (X166), cut to 8 characters, and the line "The Explorer does not show people's names yet." (NW7). The page shows no person's name. "Relationships" lists the node's FOLLOWS relationships.
- [ ] A placeholder's page opens with "Node · a placeholder, which is not a word" (K24) and "This node is not a word. It stands for a node this graph does not hold. Nothing checks it." (NW5). "Overview" holds "Stands for", with the address and its key cut to 8 characters, and "Why it is here" (X167), with "This instance's concept header {name} points at a concept header that this graph does not hold." (NW6). "Relationships" lists the REFERENCES relationships that point at it.
- [ ] Each of the four pages takes the node's worked-out name as its title, with the caption "no name of its own" (X84). None of these pages shows a mark, a tier line or the switch "Seen from". The pages of a tag node, a person node and a placeholder carry the tabs "Overview" and "Relationships" and the quiet link "Advanced" last (X126). A change entry's page has no Relationships tab and no tab row, and its link "Advanced" stands alone between the block sentence and "Overview". Each page opens from its row of the Nodes table with no route, with the trail Whole graph › Nodes › {the thing} (B13 rule f), and has its own address that opens it again (B24).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Here the page reads under "Reading {name}…" (X85). In "Nodes it touched", a target whose name has not arrived reads "{8 characters}… reading the name…" (X145). A target whose name the Explorer could not read stays a link that reads "name not read" (X41), and the strip X43 with "Try again" (X33) stands over the card.

**Dependencies:** Story 14 must ship first because a row of the Nodes table is the way in to these pages. Search does not look in tag nodes, change entries, person nodes or placeholders (B15).

**Notes for engineering:** Design: P10 and B20, with B27 for the worked-out names; screens R3-TagNode, R3-ChangeEntry, R3-PersonNode and R3-Placeholder. Nothing checks these nodes. Which nodes are not words follows the product team's reading of D39, which the owner confirmed on 2026-12-11 (D57). A person node shows no name: the product team reads the owner's brief, which puts nostr events and relays out of scope, as leaving the first version no name to show, and the owner confirmed that reading (D57). The kind lines keep the clause "which is not a word" (design call 64), which the owner kept (D57). No block sentence says that the node holds no JSON document, because the json tag node of a word holds that word's JSON as text. A reader also reaches a placeholder from the REFERENCES row on the instance's own concept header that points at it (story 11) and by its tapestryKey (story 8). No label finds placeholders alone. The link "Advanced" opens the page of story 17, which holds "Neo4j properties" only for these nodes, with no tab row (B21). In the first version a change entry opens on its own page, and a list of what changed lately waits for a later phase (D24). The product can make two more kinds of node that are not words, an imported reaction and the trust pipeline's score cards. The owner's instance held neither on 2026-12-08, no page type covers them, and this story builds none (open question 63). Facts of 2026-12-08: the owner's instance held 19,241 tag nodes, 6,190 change entries, 855 person nodes and three placeholders. Each person node held its public key and its tapestryKey and nothing else, and the three placeholders stood for other authors' concept headers. Every value on R3-ChangeEntry and the public key on R3-PersonNode are declared samples.

---

## Story 16: Nodes outside every concept

**PRD section(s):** §5.10; §5.16 (a node outside every concept); §6 (Node, Word)
**Persona(s):** The Builder Checking the Graph; The Owner Organizing Their Graph (no path step names these pages: D41 puts the headers in, following D2, and D53 makes each of these nodes a node outside every concept, which is not a word)
**Block:** Every node, and Advanced
**Suggested epic-slug:** `tapestry-explorer-nodes`

**Description:** A concept header with no superset opens a page of its own, and a header, a set or an item that no concept reaches opens as a node that is not a word.

**Acceptance criteria:**
- [ ] In the Concepts table of the whole graph, the name of a concept header with no superset in this graph opens its own page (D41). It opens with the kind line "Concept · a concept header with no superset in this graph" (K4), the header's name as title, "This concept header has no superset in this graph, so it has no sets, properties or elements here." (X100) and "This graph holds 1 of its 8 core nodes." (X101). The page has its own address that opens it again (B24).
- [ ] The page has the tabs "Overview" and "Relationships" (X178). "Overview" holds the rows "Names" and "Description" (X93), the three counts as 0, 0 and 0, and the quiet link "Open the concept header as a node" (X242).
- [ ] Two rows of the Concepts table that share a name open two pages: the concept with a superset opens its overview, and the concept header with none opens this page. Nothing on this page or in its row says who wrote the header (D2, D36). On the owner's instance on 2026-12-08, six names stood on two rows each, and each of the six concept headers by other authors opens this page.
- [ ] "Open the concept header as a node" opens the header as a node outside every concept (B20, D53). The page shows the kind line "Node · a node outside every concept, which is not a word" (K27), the header's name as title, and "This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it." (NW8) under the title. "Overview" shows "Names" (X93) and "Description" (X127), with "Not set" (X83) for a missing value. The tabs are "Overview" and "Relationships", with the quiet link "Advanced" last (X126). "Relationships" lists the relationships that start or end at the node and leaves its tag nodes to "Advanced", as a word's tab does (B26). The page has no mark, no tier line and no switch.
- [ ] Every header, set or item that no concept reaches opens the same page. Its row in the Nodes table reads "outside every concept" (X169), opens with no route and gives the trail Whole graph › Nodes › {the thing} (B13 rule f). "Advanced" holds "Neo4j properties" only, whose tag nodes include the json tag node that holds the node's JSON (B21). On the owner's instance on 2026-12-08 there were twelve such nodes: six headers by other authors, four supersets and two other items.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Here the page reads under "Reading {name}…" (X85). A card of the overview shows skeleton lines under its title while it reads, and "The Explorer could not read {name}." (X43) with "Try again" (X33) when its read fails.

**Dependencies:** Stories 2, 14 and 15 must ship first. Story 2 lists these concept headers as rows with counts of 0 (D41), story 14 gives the Nodes table rows that open the other nodes, and story 15 gives the page of a node that is not a word, which this story adds a fifth kind to (B20). Until the owner's answer of 2026-12-10 (D53) this story opened these nodes as words, on the word page of story 5.

**Notes for engineering:** Design: P6 with B30, B20 for the page of a node outside every concept, and B5 for the row; screen R3-HeaderNoSuperset. No screen draws the page of a node outside every concept: R3-WordNoConcept draws one as a word, the reading D53 replaced, so build from B20, K27 and NW8, not from that screen. A page of its own with two tabs is the product team's call (design call 39), which the owner confirmed on 2026-12-11 (D57). B30 names the tab "Relationships" and says nothing of what it lists, and no screen draws it open. Open question 61 decides among three options in a later design round: the relationships that start or end on the header, the rule of a concept's Relationships table, or no such tab. On 2026-12-10 the owner answered open question 10 with its option (b): a node that no concept reaches is not a word (D53), as the engineering record of 2026-12-04 already said (ADR tapestry-lmdb-protocol/0002, Decision 3). So nothing in engineering changes. The header's author shows in "Advanced" only (D36), and the reader reaches it from the header's node page (story 17). Lists read from everyone's point of view, so other authors' headers show here. The owner kept everyone's point of view, so the 16 nodes by other authors stay (D57). The older Concepts page left the six headers out. In the picture of a graph the header stands alone (story 21), and its preview reads "No superset in this graph" (X92) with X100 (story 25). Search leaves the four supersets and two items out, and finds the six headers as concepts (D53, story 19). The real case on the canvas is the concept header tag by another author.

---

## Story 17: Advanced: "Neo4j properties"

**PRD section(s):** §5.17 (the way in, the head, "Neo4j properties", "Author on record"); §6 (Node, Instance)
**Persona(s):** The Builder Checking the Graph (step 2, Checking what they just built; step 3, Tracking down what is broken); The Owner Organizing Their Graph (step 4, Judging what an agent made)
**Block:** Every node, and Advanced
**Suggested epic-slug:** `tapestry-explorer-nodes`

**Description:** The quiet link "Advanced" shows one node as the graph stores it on the tab "Neo4j properties": its tapestryKey, its short address, its labels, its author on record, its tag nodes and every raw property.

**Acceptance criteria:**
- [ ] On a word's page the quiet link "Advanced" is the last link of the tab row (X126). On a word at Tier 1 the link "Everything else this word holds is in Advanced." (X128) leads to the same place. Each opens Advanced with the node's own kind line (K26), the node's name, "Advanced. This is the node as the graph stores it. The Explorer only reads." (X196) and "Back to {name}" (X197), which returns to the node's page. Advanced has no switch and adds no step to the trail (B13 rule h). Its address carries "Advanced" and its tab, and it opens Advanced again (D9, B24).
- [ ] Advanced opens on "Neo4j properties" (X198). For a tag node, a change entry, a person node or a placeholder it holds "Neo4j properties" only, with no tab row (B21). A relationship's page has no link "Advanced" (B18).
- [ ] "Neo4j properties" lists, top to bottom, "tapestryKey" with the key and "Copy key" (X199), then "Address of this node" (X199) with the node's short address and "Copy link" (X13), and under them "Only the owner and the admins of this instance can open this link." (X200), then "Labels" (X199) as stored, as square tags. The short address opens the node's page with no route (B16).
- [ ] "Author on record" reads "this instance's assistant", "the instance's owner", "another author" or "No author recorded" (X201), followed by the public key cut to 8 characters where one is recorded. The caption "A node that a graph operation makes carries this instance's assistant as its author, whoever made it. A change entry says who made a change." (X202) stands under every value, "No author recorded" included. A word's own page says nothing of its author (D36).
- [ ] "Tag nodes · {n}" (X199) lists one row for each tag node, with its type, the first 80 characters of its value and a link to its page. The json tag node's row draws no value, and where a row draws the value the link's accessible name adds that value as drawn (L25).
- [ ] The table of every raw property as stored follows under "Property" and "Value" (X203), tapestryValue among its rows, and a timestamp shows the stored number beside a readable date. Its last row is "Neo4j id" (L23), with the caption "Neo4j's own id. It can change. Use the tapestryKey." (X204).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Here the page reads under "Reading {name}…" (X85). "Copy key" and "Copy link" read "Copied" (X14) for two seconds after a press, and "Could not copy. Select the text and copy it yourself." (X15) stands beside the button when the browser refuses.

**Dependencies:** Stories 5 and 8 must ship first. Story 5 gives the word page whose tab row ends with the link, and story 8 opens a node from the short address that "Address of this node" shows. Story 15, earlier in this block, gives the pages that the rows of "Tag nodes" link to, and its pages carry the same link "Advanced".

**Notes for engineering:** Design: P11 and the first tab of B21, with B16 for "Address of this node" and B20 for a node that is not a word; screens R3-AdvancedNeo4j and R3-AdvancedTagNode. The owner kept four calls on 2026-12-11 (D57): tapestryKey and tapestryValue among the Neo4j properties, where the brief leaves them out (design call 57); opening on "Neo4j properties", which puts the stored JSON two steps from a word's page, a friction on the Builder's path (design call 58); the label "Author on record" (design call 60); and its caption under every value (design call 96). The value "this instance's assistant" compares the author with the instance's assistant key, written <SBA> in the PRD. That key differs on every instance, so no screen holds it as a fixed value. On 2026-12-08, of the 3,034 nodes on the owner's instance that were not tag nodes, change entries or person nodes, 3,018 carried the instance's assistant as author and 16 carried one of four other authors' public keys. Open question 7 asks where an agent or a tool reads the form of the short address: the instance's web address, then the Explorer's path for a node, then the node's tapestryKey (B16). The spelling in B24 is a proposal, and engineering sets it. X200 speaks of the Explorer's own link only, and whether anything never published is private is open question 45. The tab "Stored JSON" of story 18 waits on open question 2: on 2026-12-08 three nodes held the instance's own changes to another author's word or a firmware word in a separate part on the node, and no screen draws one. "Advanced" only reads (D3). The edit of a word's stored JSON waits for Phase 2 (open questions 40 and 41). R3-AdvancedNeo4j draws the JSON Schema node of the concept written content with seven tag nodes and the declared sample tapestryKey. The value "No author recorded" on R3-AdvancedTagNode is inferred. Hints on "tapestryKey" and "Author on record" come with story 26.

---

## Story 18: Advanced: "Stored JSON"

**PRD section(s):** §5.17 ("Stored JSON" and the card "Compared"); §6 (Stored JSON, Validation result); §7.3
**Persona(s):** The Builder Checking the Graph (step 3, Tracking down what is broken); The Owner Organizing Their Graph (step 4, Judging what an agent made)
**Block:** Every node, and Advanced
**Suggested epic-slug:** `tapestry-explorer-nodes`

**Description:** For a word, the tab "Stored JSON" shows the json tag node, tapestryValue and the Tapestry JSON, what each place holds, a mark against each validation node, and every difference between the places.

**Changed by PRD D59 (2026-12-11):** the word's own mark reads only the Tapestry JSON in the Tapestry LMDB, so the three cases of open question 32 no longer bear on a mark. The marks of each place in "Stored JSON" are this story's own (D34, D55), and its planning takes D55 up again in the light of D59.

**Acceptance criteria:**
- [ ] For a word, Advanced shows the tabs "Neo4j properties" and "Stored JSON" (X198) and still opens on "Neo4j properties". "Stored JSON" shows "tapestryKey" with the key, then "The Explorer checks each place on its own. The word's page shows one mark for the word." (RA1), then one card for each place in this order: "json tag node", "tapestryValue", "Tapestry JSON" (X205, D37), then the card "Compared". Its address carries the tab and leaves out the viewer, so it opens the tab again with no viewer open (B24).
- [ ] Each card names its place and says where it is: "In Neo4j: a tag node of type json, joined to this node." (RA7), "In Neo4j: this node's tapestryValue property, as stringified JSON." (RA8) or "In the Tapestry LMDB, under this node's tapestryKey." (RA9). It says what the place holds as plain text, never a pill and never red: "Holds · JSON", "Holds · text that is not JSON" or "Holds · nothing" (RA2). Under tapestryValue, when it equals the node's name, "Today it holds this node's name." (RA3) follows. A place that holds text shows "View" (X207), which opens a viewer in the card with every line as the place stores it, and "Hide" closes it. A place that holds nothing has no "View".
- [ ] A place that holds JSON shows a mark against each of the word's validation nodes, "Passes", "Fails" or "Could not be checked", each with its reasons (D31, D34). Advanced judges each place alone: it reads the JSON Schema strictly on that place and looks in no other place. So a json tag node that lacks a graphContext the JSON Schema requires gets "Fails" with "graphContext is missing." (RA4) and no line about building. A place that holds text that is not JSON reads "Could not be checked. This place holds text that is not JSON." (RA5) once, and a place that holds nothing reads "Could not be checked. This place holds nothing." (RA6) once, in place of the marks.
- [ ] The Tapestry JSON card carries its build line: "Built {date}." (RA10) when it holds JSON, "Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now." (RA11) when the node carries a build date and the place holds nothing, or "Never built." (RA12) with no build date. The date reads in full, as in "16 Nov 2026, 07:23 UTC". On the owner's instance on 2026-12-08, the JSON Schema node of the concept dog carried the build date 16 Nov 2026, 07:23 UTC, and the Tapestry LMDB held nothing for it, so its card shows RA11 (R3-StoredBuiltGone).
- [ ] The card "Compared" shows one line for each pair of places that hold JSON, named as in "json tag node and Tapestry JSON" (X208): "Compared · strictly equal", "Compared · different, 1 difference" or "Compared · different, {n} differences" (RA13). Two places are equal only when what they hold is identical (D38). A pair that differs lists each difference as a row under "Where" and "{place} holds" for each place, the first 20 rows and then "Show all {n}" (X209). RA15 stands under a pair that holds the Tapestry JSON and differs. With fewer than two places that hold JSON the card reads "Compared · nothing to compare", then "Only one place holds JSON." or "No place holds JSON." (RA14). No sentence judges a difference.
- [ ] A word with two json tag nodes shows a card for each, "json tag node 1 of 2" and "json tag node 2 of 2" (X206), and "Compared" lists the pair as "json tag node 1 and json tag node 2" (X208). On the owner's instance on 2026-12-08, the instance's own concept header of the concept tag had two json tag nodes that were strictly equal, so its tab shows four cards for the places, then the card "Compared" with "Compared · strictly equal" for the pair (R3-StoredTwoTags).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. Here each place and the card "Compared" load on their own. A place shows "Reading the {place}…" (L15) over three bars while it reads. A place whose read fails shows "Holds · not read" (X211), then X46 for the Tapestry JSON or X47 for a place in Neo4j, and "Try again" (X33), and the other places still show. "Compared" reads "Comparing…" or "Waiting for {place}" (X210) while it waits, and X48 after a failure. A mark that has not arrived reads "Checking…" (X104) and never "Could not be checked".

**Dependencies:** Stories 4 and 17 must ship first. Story 4 gives the marks and their reasons against each validation node, and story 17 gives Advanced, its head and its first tab.

**Notes for engineering:** Design: the second tab of B21; screens R3-StoredToday, R3-StoredBuiltGone, R3-StoredBuilt, R3-StoredThree, R3-StoredInvalid, R3-StoredTwoTags, R3-StoredView and R3-DarkStoredToday. Three screens draw real states. R3-StoredToday draws the JSON Schema node of the concept written content: only the json tag node holds JSON, tapestryValue holds the node's name, and no build has run. R3-StoredBuiltGone draws the build date with no Tapestry JSON now. R3-StoredTwoTags draws the two json tag nodes that are strictly equal. R3-StoredBuilt, R3-StoredThree and R3-StoredInvalid draw declared samples. The owner named three places (D37), equivalence as strict equality (D38) and marks against the word's own validation nodes (D34). On 2026-12-11 the owner kept the three places over engineering's two, kept every place marked against the word's validation nodes whole, with no JSON Schema of its own, and applied D34 and D38 to every place and every pair, with each place judged alone (D55, open questions 12, 14 and 31). No engineering record changes. Advanced sets nothing aside where the product's write check answers "waiting", by the owner's decision (D54). Strict equality in "Compared" stands as written, and the owner takes it up again at this story's architecture gate, with engineering (D55, open question 13): bring the question back to the owner there. Setting the built parts aside needs a list of the parts building adds, which the record of 2026-12-01 leaves to the build. Today building adds graphContext, fills in the word's slug, name and word types where they are missing, and copies what firmware's install recorded. It also lays the instance's own changes over another author's word, and those are the instance's own content, so such a list leaves them out. Two lines of a card assume today's store. RA8 says tapestryValue is on the node, and RA9 names the Tapestry LMDB as it is now. When engineering puts a large tapestryValue in the Tapestry LMDB behind a pointer, and gives the Tapestry LMDB two tables, both need new words. When engineering moves a word's JSON into tapestryValue, the json tag node's card shows what the tag then holds. Three cases stay open, and no screen writes them as open (open question 32): which json tag node the word's mark uses when two differ, whether the Explorer applies the instance's own changes to another author's word before it checks, and which place the mark reads once tapestryValue holds JSON. Whether "Stored JSON" shows those changes as a fourth holder of content is open question 2. The PRD gives no answer as drawn or as written now, no screen draws such a word, and these criteria show the three places of D37. The Explorer works each mark out when the reader opens the page and keeps none (D57). Building adds graphContext and other worked-out parts, so every built word shows a difference against its json tag node, and "Compared" lists all of it (D38). The Explorer reads the graph in Neo4j and the Tapestry LMDB beside it, and it writes nothing back (7.1, 7.3). The edit of a word's stored JSON waits for Phase 2 (D3, open questions 40 and 41). One card for each place is design call 59, which the owner kept (D57). Facts of 2026-12-08: a json tag node held the JSON on 2,985 nodes, tapestryValue held each node's name on 2,419 nodes and held no JSON, the Tapestry LMDB held nothing for any node, 610 nodes carried a build date, and eight nodes had two json tag nodes, identical in each case. On the canvas a viewer cuts a stored text at 40 lines with L18, and the product shows every line with no such caption. AN8 and L7 name "View", "Hide" and the viewer, and story 28 checks them. Hints on the names of the three places come with story 26.

---

## Block 4: Search, tapestries and pictures
*Suggested epic-slug: `tapestry-explorer-search-tapestries`*

Block 4 adds the ways a reader finds a thing and narrows what they look at: search with its results page, the graph picker, the picture of a graph, a tapestry as the graph in view with a page of its own, the links that lead out of a tapestry and back, and the three pictures of one concept. After this block engineering can demo Journey 3 of the design guide: open the graph picker, choose physics, read its three concepts with their counts, search inside it for a remembered term, open the idea that search finds and see where it sits in the trail, then look at the tapestry's picture. The owner's success measure 4, "I can follow Physics" (D28), becomes testable here: the owner opens the Physics tapestry, finds an idea in it by a term they remember, and sees where it sits without reading JSON.

---

## Story 19: Search and the results page

**PRD section(s):** §5.3, §6 (Search result), §8.1 (Search; Opening a node from its tapestryKey)
**Persona(s):** The Owner Organizing Their Graph; The Owner Who Is Not a Developer; The Builder Checking the Graph
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** A reader types a term they remember and finds each concept and word whose name, description or field values hold it, with the place the term was found, in a search panel and on a results page.

**Acceptance criteria:**
- [ ] The context row holds a search box with the visible label "Search the whole graph" (X10) and no placeholder text. With one character typed, the panel reads "Type two or more characters." (X56). With two or more, it lists up to eight results and ends with the link "Open the results page" (X213). The arrow keys move the marked result, Enter opens the marked result or, with none marked, the results page, and Esc closes the panel (B15).
- [ ] A term matches a whole word or the start of a word in a name, a description or a field value (D25). Typing "phys" lists the concepts and words that hold "physics" in any of those places. Letters in the middle of a word give no match.
- [ ] Results are concepts and words only. A concept and its concept header make one result, the concept, and each node shows once. No result is a tag node, a change entry, a person node, a placeholder or a node outside every concept (D53). A concept header with no superset in this graph is a row of the Concepts table, so it comes up as a concept. Matches in a name come first, then matches in a description, then matches in a field.
- [ ] Each result shows its name as a link, its kind line, "Found in: {places}" (X54) and the passage, with the found term in semibold and underlined. A term found in several places lists each, as in "Found in: Description, definition, aliases". Opening a result opens its page with no route and a trail built from where it sits (B13 rule f): a concept reads Whole graph › Concepts › {concept}, and an element reads Whole graph › Concepts › {the concept B11 picks} › Elements › {word}.
- [ ] The results page (P12) shows the kind line "Search · {graph}" (K25), the title "Results for “{words}”" (X52) and the total "{n} results in {graph}" (X53), with {graph} as "the whole graph" (W5), then the rows, 25 to a page, with "Previous" and "Next" (X71). It has no tabs, no list toggle and no "Preview" (X69) on its rows. Its trail reads Whole graph › Search “{words}” (B13), and its address carries the typed words, so opening that address again shows the same results.
- [ ] Pasting a tapestryKey, or "tapestry:" followed by a key, gives one first result, "Open the node with this tapestryKey" (X55), which opens that node's page with no route. A key that names nothing opens the not-found page (P14). On that page, "Search the whole graph" (X51) puts the cursor in the search box, with nothing typed, and the page, its address and its trail stay (D56).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The search panel and the results page read "Searching {graph}…" (X57) over skeleton rows and keep earlier results until new ones arrive. A failed search reads "The Explorer could not run the search. The graph did not answer." (X42) with "Try again" (X33), and the typed words stay. A search that finds nothing reads "Nothing in {graph} matches “{term}”. Search looks in names, descriptions and field values." (X58).

**Dependencies:** Story 5 must ship first because a result opens a word's page at its tier. Story 8 must ship first because a pasted tapestryKey opens a node by its key or the not-found page, and story 8 brings the trail of story 7 with it.

**Notes for engineering:** On 2026-12-08 the product's search operation matched whole words only and could not keep to one tapestry. The first version needs both, and engineering decides how to give them (open question 1). Open question 30 asks whether letters in the middle of a word match. Criterion 2 follows option (a), as drawn, and if the owner chooses (b), criterion 2 changes. One limit of today's search stays by the product team's call, which the owner confirmed: search finds a word whose JSON has moved from the graph into the Tapestry LMDB by its name and description only (D57, design call 79). On 2026-12-08 no node on the owner's instance had a Tapestry JSON, so the limit touched no word there, and no screen draws it. A word opened from a result opens seen from the concept B11 picks, and that choice also sets its trail (D57; the trail rules are design call 7). Search reads the graph in Neo4j and returns every author's concepts and words with no mark of who wrote them (D2). Which nodes are words, and so which nodes search returns, follows the product team's reading of D39, which the owner confirmed (D57), save that a node no concept reaches is not a word (D53). The product's search operation returns a match whatever reaches it, so the Explorer leaves out each header, set or item that no concept reaches, and keeps a concept header with no superset as a concept. On 2026-12-08 that left out four supersets and two other items. "Searching as" in the account menu changes nothing here, and every list takes everyone's point of view (D57). The label X11 inside a tapestry comes with story 20. Search inside a tapestry, with the link X59, is story 22. A pasted key that names a node outside the tapestry (B28) is story 23. The not-found page of story 8 leaves out the link "Search the whole graph" (X51) until the search box exists (D62), so this story adds the link under X51's first line, before "Go to Concepts", as R3-NotFound draws it, and makes it work: the press puts the cursor in the search box, whose label X10 holds the same words, and nothing else changes (D56). The key names nothing, so the reader types a name. No new words, screen or form of address come with it, and the results page stays as it is. The link reads as a link, and a text link and a text button share one look, so engineering chooses which element moves the focus. It is a press, so design call 35, no one-key shortcut to search, still holds. P14's trail reads "Whole graph", so the box there reads X10. If a later story keeps a tapestry in view on the not-found page, the link's words call for a change to the whole graph first, as X59 makes, and story 23 settles it. On the canvas the typed words "phys", "random walk", "geon" and "zebra" are sample input, the total 54 on R3-SearchResults is a sample, and the canvas assembled every result from real names because search refused a reader with no sign-in. Screens: R3-SearchOpen, R3-SearchResults, R3-SearchKey, R3-SearchNothing. Journey 6 of the design guide walks the pasted key.

---

## Story 20: The graph picker

**PRD section(s):** §5.2, §6 (Graph; A reader's visit), §8.1 (The graph picker, and a tapestry as the graph in view)
**Persona(s):** The Owner Organizing Their Graph
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** A reader opens the graph picker, sees each kind of graph the instance holds with its count, and chooses the whole graph or one tapestry as the graph in view.

**Acceptance criteria:**
- [ ] The context row holds, left to right, the picker button "Whole graph" (X8), the trail with "Copy link" (X13) beside it, and the search box (B1). Pressing the picker button opens the graph picker (B3), a floating panel named "Choose a graph" (L14) with two panes. The left pane, "Kinds of graph" (L12), lists "Whole graph", "Tapestry", "Brain", "One concept's own graph" and "Other" (X60), with "Whole graph" first, a count beside each of the other four, and "In view" (X66) beside the graph in view.
- [ ] Pointing at a kind shows its name in the right pane as a plain heading with no hint, then names only, with no description. On the owner's instance on 2026-12-08, "Tapestry" reads 7 and lists bot team, firmware, infinite harness, physics, tapestry protocol, test ontology and validation in name order, each a link.
- [ ] "Brain" reads 0 with "No brains yet." (X61) (D5). "One concept's own graph" and "Other" each show their count with "You cannot choose these yet." (X62) and "A concept's page shows its own graphs under Core nodes and Pictures." (X63), list no names, and offer nothing to choose (D8).
- [ ] Choosing a tapestry opens that tapestry's Concepts table and starts a new trail that begins with the tapestry's name (B13 rule f). The picker button then reads "Tapestry: {tapestry}" (X9) with the link "Whole graph" (X8) beside it, and the search box label reads "Search the tapestry {tapestry}" (X11). Esc closes the panel and changes nothing.
- [ ] Choosing "Whole graph" in the picker, or the link "Whole graph" beside the button, opens the whole graph's Concepts table, starts a new trail, and returns the picker button to "Whole graph" (X8) and the search label to "Search the whole graph" (X10).
- [ ] The address carries the graph in view (D9, B24). "Copy link" (X13) on a page inside a tapestry gives a link that opens the same page inside the same tapestry, and the browser's Back after a change of graph returns to the address before.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While the picker reads, a skeleton bar stands in place of each count, and "Reading the list of graphs…" (X195) stands over three bars in the right pane. A failed read shows "The Explorer could not read the list of graphs. The graph in view stays as it was." (X44) with "Try again" (X33), and the graph in view stays. With none of a kind, the right pane reads "No brains yet." (X61), "This graph holds no tapestry yet." (X65) or "No other graphs in this instance." (X64).

**Dependencies:** Stories 2, 14 and 19 must ship first because the graph in view that the picker sets governs the Concepts table, the Nodes table and search, and a choice opens a graph's Concepts table and changes the search label.

**Notes for engineering:** The reader chooses the graph in view in the picker (D8), and every list, count and search follows it. Inside a tapestry, the link "Whole graph" (X8) beside the picker button, the link "Search the whole graph" (X59) and a link to a node outside the tapestry (B28, story 23) also change it to the whole graph. This story delivers the choice, the change to the context row and the address. What a chosen tapestry holds, its page, and how each tab and search read inside it are story 22. On 2026-12-08 no operation listed every graph with its kind, and the picker needs every tapestry by name and a count for each kind. Engineering decides how to give them (open question 1). On the owner's instance on 2026-12-08 the picker counts 92 for "One concept's own graph" and 184 for "Other". Both counts are inferred, because no saved read gives either. They follow the filing that D8 carries: a concept's concept graph is "One concept's own graph", and its property tree graph and core nodes graph are "Other". Design call 17 records this filing as the owner's choice. Filing all three under the first kind gives 276 and 0. A kind the reader cannot choose shows its count and one line and no names. The owner kept design call 6: the picker lists no names for those kinds (D57). Choosing those kinds, and a brain, belong to Phase 5 (D5, D8, open questions 44 and 46). The picker lists the tapestries the graph in Neo4j holds, whoever wrote them, so a tapestry that exists only as a signed record does not appear (open question 3). Every list takes everyone's point of view on every visit (D57). The terms panel explains each kind (T30, T31, T32, T52, T53), and story 26 builds it. Screens: R3-GraphPicker (the part, which also holds its reading and failed looks), R3-PickerOpen, R3-PickerBrain, R3-PickerOther, R3-DarkPickerOpen. Journey 3 of the design guide starts here.

---

## Story 21: The picture of a graph

**PRD section(s):** §5.7, §6 (Join between two concepts; Plain sentence), §8.1 (The picture of each graph)
**Persona(s):** The Owner Organizing Their Graph; The Builder Checking the Graph
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** The whole graph's tab "Picture" draws each concept header paired with its superset, a solid line for each relationship the graph holds between them, and a dashed line where two concepts join, so a reader takes in at one glance how the concepts hang together.

**Acceptance criteria:**
- [ ] The whole graph's tab "Picture" (X172, P3, B22) shows the line "Select a concept to see its lines to other concepts." (X185), a filter box, the picture and its foot, and the tab's address opens it again. The picture opens at reading size: each concept header above its superset, the pairs in rows of five in name order, and every node a card with its name and its role caption, "concept header" or "superset" (X183). On the owner's instance on 2026-12-08 it draws 92 pairs and 6 lone concept headers.
- [ ] A solid line IS_THE_CONCEPT_FOR joins the two nodes of every pair, and a solid line IS_A_SUPERSET_OF joins two supersets that the picture draws. On the whole graph a line between two pairs shows for the selected pair only: selecting a pair gives it the selected look and draws its lines to other pairs.
- [ ] A dashed line joins two concepts where a property of one takes its values from the other, or where a set of one sits inside a set of the other (D45). One dashed line stands for every property and set that join the same two concepts, and it shows only where no solid line already joins the two pairs. A concept that takes values from itself draws no line, and its pair carries the text button "Takes values from itself · {n} properties" (X184) under the header, whose accessible name is "{words}, {concept}" (L24). A concept header with no superset stands alone.
- [ ] The foot holds, in order, the legend "Solid line: a relationship the graph holds. Dashed line: two concepts joined through a property or a set." (X182), the sentence X181, the text buttons "Zoom in", "Zoom out", "Fit all" and "Reading size" (X180), the heading "Relationship types" (L9) over the choice buttons "IS_THE_CONCEPT_FOR", "IS_A_SUPERSET_OF" and "HAS_ELEMENT" (X186), and last "{table} holds the same content as a table." (X188) with "Open {table}", where {table} reads Concepts. The first two types open pressed and HAS_ELEMENT opens unpressed. Pressing HAS_ELEMENT draws it from a superset to each concept header directly in it.
- [ ] "Fit all" shows every concept as a small mark with no name, and the pairs that match the filter and the selected pair take the accent. "Reading size" returns to the named pairs. Of the two, the one in use reads as plain text and tells assistive technology that it is current. "Zoom in" and "Zoom out" change the scale, dragging moves the picture, and scrolling zooms only after the picture has focus.
- [ ] Typing in the filter box mutes each pair whose name does not match and keeps every pair in its place. Tab moves through the nodes in name order, then through the lines. A dashed line reads "{a} and {b} are joined through a property or a set." (L10) to assistive technology, and a solid line reads the plain sentence of its type (D46). Every change of state is instant, with no motion (B35).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While the picture reads, a skeleton stands under "Drawing the picture of {name}…" (X189). A failed picture reads "The Explorer could not draw this picture. {table} holds the same content." (X45) with the link "Open {table}", where {table} reads Concepts.

**Dependencies:** Stories 2 and 14 must ship first because the picture draws the concepts that the Concepts table lists, its foot opens that table, and the tab "Picture" joins the whole graph's tab row that story 14 adds.

**Notes for engineering:** Selecting a node or a line opens the preview panel (B14), and story 25 builds that panel with what each preview holds. A pair previews as a concept. A lone header previews as "No superset in this graph" (X92) with X100. A dashed line lists each relationship behind it, one row each, with its plain sentence where a simple rule gives one (D46) and a link to its page. The button X184 lists each property. The Explorer works out the joins, like every line, from the graph when the page opens, and nothing stores them (7.3). The picture draws every author's concept headers with no mark of who wrote them, the six by other authors that stood alone on 2026-12-08 among them (D2, D41). Everyone's point of view applies, so those six stay in the picture (criterion 1, D57). Open question 29 asks how the whole graph's picture opens. As drawn it opens at reading size and draws lines between pairs for the selected pair only (design call 48), and if the owner chooses option (b) or (c), criteria 1, 2 and 5 change. Open question 20 asks whether HAS_ELEMENT lines draw on a press, from the start or never, and no screen draws the pressed state (criterion 4). One dashed line for each two concepts and the button X184 are design call 49. The picture leaves out a superset whose concept header sits outside the graph in view, design call 50, which matters inside a tapestry (story 22). The owner kept both calls on 2026-12-11 (D57). On the canvas the names of the 92 supersets are inferred from each concept's plural name, and the filter "phys" marks 10 concepts on R3-GraphPictureAll. The design guide's section "Pictures" gives the node card, the line, the line label, the line target and the own-concept button with their sizes, and the layouts "Picture of a graph" and "Fit all". Stories 22 and 24 reuse these pieces, so build each once. B34 gives no words for the picture of a graph that holds no concept, and the words file sends a builder who needs one to the product team. Screens: R3-GraphPicture, R3-GraphPictureAll, R3-LoadingPicture.

---

## Story 22: A tapestry as the graph in view, and its page

**PRD section(s):** §5.8, §6 (Tapestry; What the graph in view holds), §7.3, §8.1 (The graph picker, and a tapestry as the graph in view), §10 (measure 4)
**Persona(s):** The Owner Organizing Their Graph; The Owner Who Is Not a Developer
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** A reader who chooses a tapestry reads its page, where the Concepts, Nodes and Picture tabs and search all draw on what the tapestry holds.

**Acceptance criteria:**
- [ ] A tapestry's page (P4, B32) opens when a reader chooses the tapestry in the graph picker, or presses "Read this tapestry as the graph in view" (X157) on the tapestry opened as a word (story 12). It shows the kind line "Graph · a tapestry, a group of concepts woven together" (K2), the tapestry's name as title, and its description, six lines, then "Show all" (X70). The tabs "Concepts", "Nodes" and "Picture" (X172) follow, with no Relationships tab, and each tab's address opens that tab again inside the tapestry.
- [ ] The tapestry holds the nodes and relationships its own list names, what each member concept's own graphs list, and each member concept's class thread to any depth, with no tag node (D6, D42, D43). Its Concepts tab lists the concepts its own list names, with the four filter choices at the tapestry's counts. A concept header that the tapestry holds only as an element of another concept shows under that concept's Elements. On the owner's instance on 2026-12-08, physics shows three rows with sets, properties and elements of 32, 16 and 55 (physics glossary entry), 5, 23 and 14 (physics manuscript) and 1, 6 and 2 (physics stub), and the total line reads "3 concepts" (L20).
- [ ] The Nodes tab lists what the tapestry holds under the headings of the Nodes table and one more, "In by" (X173), which reads "the tapestry's list", "a concept's graph" or "a class thread" and carries the hint X174. The caption reads "What this tapestry holds, and what brings each node in." (CP9). The label buttons list only the labels the tapestry holds, each as "{label} · {meaning}" (L22) with no count, and no row is a tag node. On 2026-12-08 each of the 71 ideas of physics shows as a row whose "In by" reads "a class thread".
- [ ] The Picture tab draws the picture of a graph for the tapestry, with every line shown. It draws a join where the graph holds the relationship and both concepts are in the tapestry, and it draws no superset whose concept header sits outside the tapestry. From the reads of 2026-12-08, physics draws three pairs, one dashed line from physics manuscript to physics glossary entry, and the button X184 on physics glossary entry and on physics manuscript, with physics stub joined to nothing. From the same reads, bot team draws six pairs and nine dashed lines.
- [ ] Search inside a tapestry returns nothing outside it, and the results page reads "Search · {graph}" (K25) and "{n} results in {graph}" (X53) with {graph} as "the tapestry {tapestry}" (W5). Inside physics, a term from the name, the description or a field of one of its ideas lists that idea, and opening it shows the idea's page with the trail physics › Concepts › {the concept B11 picks} › Elements › {word}. A search that finds nothing reads X58 and then the link "Search the whole graph" (X59), and the graph in view changes only when the reader chooses that link.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. A tapestry that lists no concept reads "No concepts yet." (L16) on its Concepts tab and "Nothing to draw. This tapestry lists no concept." (X190) on its Picture tab. A tapestry that holds no node reads "No nodes yet." (L17) on its Nodes tab. In the body of L16 and of L17, {graph} reads "the tapestry {tapestry}". On the Nodes tab, as R3-TapestryMissing draws it, a node the tapestry lists and the graph does not hold stays a row with no link, "Not in this graph · {slug}" (X175), and the total reads "{n} listed, {m} in this graph" (X176) (B29).

**Dependencies:** Story 20 must ship first because a reader chooses a tapestry in the graph picker. Story 21 must ship first because the Picture tab draws the picture of a graph. The Nodes table and search come from stories 14 and 19, which ship earlier in the queue, and each gains its tapestry form here. Story 23 then adds the links that lead out of a tapestry and back.

**Notes for engineering:** This story makes success measure 4 (D28) testable. Journey 3 of the design guide walks it: the picker, physics, a search for "random walk" (sample input) and the idea MERW (R3-PhysicsSearch, R3-PhysicsIdea). Whether an idea shows its named fields at Tier 2 depends on its mark against its own concept's JSON Schema (§10, measure 4). The measure needs the physics tapestry in the graph. On 2026-12-08 the graph held a tapestry named physics, and its node carried no mark of a signed record. The Explorer reads the graph in Neo4j and reads no relay, so a tapestry that exists only as a signed record does not appear (7.1, open question 3). By the lists alone physics held about 30 nodes and none of its 71 ideas on that date, because no graph listed a set other than a superset, or any element. The class thread brings the ideas in (D43). Counts and search kept to one tapestry need reads the product lacked on 2026-12-08, and engineering decides how to give them (open question 1). The Explorer works out what a tapestry holds when the page opens, and nothing stores it (7.3). A tapestry holds every author's nodes with no mark of who wrote them (D2), and every list takes everyone's point of view (D57). Where the tapestry's own list and the graph differ, the picture follows the graph (D57, criterion 4). On 2026-12-08 the tapestry bot team listed six concept headers and five supersets. Inside a tapestry the preview of a join adds one line of X187 for each property, saying whether the tapestry's own list names the relationship. That line opens in the preview panel that story 25 builds. The page has no Relationships tab (criterion 1), and a remembered term matches a whole word or the start of one (criterion 5) (D57). Open question 22, on what the count of properties covers, bears on the counts of properties in criterion 2. The Picture tab draws a line from a superset to a concept header only once a reader presses HAS_ELEMENT (criterion 4), the trail of criterion 5 takes the concept B11 picks, and search finds a word whose JSON sits in the Tapestry LMDB by its name and description only (criterion 5) (D57). The owner kept design calls 16 (criterion 2), 41, 42, 43 ("In by"), 44 (rows the graph does not hold) and 92 (label buttons with no count) on 2026-12-11 (D57). On R3-PhysicsNodes the eight labels, the values of "In by" and the total 172 are inferred. R3-TapestryMissing is a sample, because no real tapestry lists a node the graph lacks. Showing a tapestry to other people and teaching from one belong to a separate public page, designed later, which the product team places in Phase 4 (D14, D23, open question 44), and making or changing a tapestry belongs to Phase 2 (D3). Screens: R3-Physics, R3-PhysicsNodes, R3-PhysicsPicture, R3-PhysicsSearch, R3-BotTeamPicture, R3-TapestryMissing, R3-DarkPhysicsPicture.

---

## Story 23: The edge of a tapestry

**PRD section(s):** §5.8 (a link that leaves a tapestry), §5.12 (a concept outside the tapestry in "Seen from"), §8.1 (The graph picker, and a tapestry as the graph in view)
**Persona(s):** The Owner Organizing Their Graph (step 5)
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** A reader inside a tapestry who follows a link to a node the tapestry does not hold reads that node in the whole graph, sees that they left the tapestry, and can go back to it.

**Acceptance criteria:**
- [ ] A link to a node the tapestry does not hold stays a link, and a link by key of this kind carries "outside {tapestry}" (X241). Opening it changes the graph in view to the whole graph: the picker button reads "Whole graph" (X8), the trail gains the step, and the line "{name} is not in {tapestry}. You are reading the whole graph now. Back to {tapestry}." (X67) stands under the trail. "Back to {tapestry}" returns to the page the reader left, inside the tapestry. The same line shows when an address or a pasted tapestryKey names such a node, and the switch "Seen from" lists a concept outside the tapestry last, with "outside {tapestry}" (X68) (B28, B11).
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. The line X67 shows while the page under it still reads, as R3-PhysicsOutside draws it over a word whose tier line reads "Working out which view to show…" (TL6).

**Dependencies:** Story 22 must ship first because this story starts inside a tapestry as the graph in view. It changes, inside a tapestry, behavior that earlier stories build: the address that opens a node (stories 7 and 8), the switch "Seen from" (story 9), links by key (story 10) and a pasted tapestryKey in search (story 19).

**Notes for engineering:** Design: B28 ("The edge of the graph in view") and B11; screens R3-PhysicsOutside, R3-WordLinkValues and R3-PhysicsIdea. Widening the graph in view to the whole graph when a link leaves the tapestry is design call 40, which the owner confirmed on 2026-12-11 (D57). The state "outside physics" is a declared sample, because no saved read holds the target of the link by key in the field project of a physics glossary entry. A tapestry holds every author's nodes with no mark of who wrote them (D2), and every list takes everyone's point of view (D57). Which concept a word opened with no route is seen from follows B11 (D57).

---

## Story 24: One concept's three pictures

**PRD section(s):** §5.9 (Pictures), §8.1 (One concept)
**Persona(s):** The Builder Checking the Graph; The Owner Organizing Their Graph; The Owner Who Is Not a Developer
**Block:** Search, tapestries and pictures
**Suggested epic-slug:** `tapestry-explorer-search-tapestries`

**Description:** A concept's tab "Pictures" draws the concept three ways, "Main", "Property tree" and "Set tree", so a reader takes in its core nodes, its properties and its sets at one glance.

**Acceptance criteria:**
- [ ] A concept's tab "Pictures" (X177, B22) opens on "Main", under a row of three choice links, "Main", "Property tree" and "Set tree" (X179), and the current one tells assistive technology that it is current. Each of the three has its own address, so opening the address of a concept's Set tree again opens that Set tree (B24). A concept's pictures have no filter box.
- [ ] "Main" draws the concept header in the middle, the JSON Schema node to its left with the caption "JSON Schema · validation node" (X183), and the superset below. A solid line joins the JSON Schema node to the header and the header to the superset, each in the direction the graph holds, with its relationship type beside it. A concept with no JSON Schema node draws the header at the left and no first line (B33).
- [ ] "Property tree" draws the JSON Schema node, the primary property and every property under it, joined by IS_A_PROPERTY_OF, one node to a row with each child indented under its parent. It leaves out the concept's set of properties, which the Core nodes table lists. On the owner's instance on 2026-12-08 the Property tree of grok bot draws eight nodes and seven lines. A concept with only its primary property shows "The concept **{concept}** has one property node, its primary property. No property sits under it." (X120) with the link "Open Properties", as the concept dog did on 2026-12-08.
- [ ] "Set tree" draws the superset and every set under it, joined by IS_A_SUPERSET_OF. A set inside several sets shows once, under its first parent, and has a line to each set it sits inside.
- [ ] Every node of the three pictures is a card with its name and its role caption (X183). Selecting a node or a line gives it the selected look. In a tree a reader selects a relationship by the segment that enters the child, and the shared trunk is no control. Tab moves through the nodes in name order, then through the lines, and each line reads the plain sentence of its type to assistive technology, as in "{property} sits under {parent} in the property tree." (RT12). Every arrow points the way the graph holds it, and every change of state is instant (B35).
- [ ] Each picture's foot holds the legend (X182), the sentence X181, the zoom buttons (X180), and last "{table} holds the same content as a table." (X188) with "Open {table}", which opens the concept's own table that holds the same content.
- [ ] Each part this story adds shows its designed state while the Explorer reads, when the read fails, and with nothing to show (B34), in Light and in Dark. While a picture reads, a skeleton stands under "Drawing the picture of {name}…" (X189), with {name} as the concept's name. A failed picture reads "The Explorer could not draw this picture. {table} holds the same content." (X45) with the link "Open {table}". With nothing to draw, the Property tree shows X120 as criterion 3 gives.

**Dependencies:** Story 3 must ship first because the pictures sit on a concept's page beside the tables their foot opens. Story 21 must ship first because these pictures reuse the picture pieces it builds.

**Notes for engineering:** The three pictures reuse the node card, the line, the line label, the line target and the foot of story 21, and the design guide's layouts "Tree" and "Main picture of a concept" give their sizes. Selecting a node or a line opens the preview panel (B14), which story 25 builds. What a concept holds follows D42 and D43, as on the rest of its page (story 3), and the Explorer works each picture out from the graph when the page opens (7.3). Every list takes everyone's point of view on every visit (D57). A line's plain sentence follows D46 and the rules RT1 to RT13, and no picture of the first version draws a solid line whose type has no RT sentence. The words file names {table} in X188 as Concepts, Sets, Properties or Core nodes, and pairs "Open Properties" with X120 on the Property tree. It pairs no table with "Main" or "Set tree", so engineering confirms Core nodes and Sets for those two with the product team. The Property tree leaves out the set of properties by design call 93, which the owner kept (D57). A concept with no JSON Schema is a declared sample, because no concept lacked one on 2026-12-08 (B33). Screens: R3-DogPictureMain, R3-GrokBotPropertyTree, R3-CustomNipSetTree.

---

## Block 5: Panels, terms and the finish
*Suggested epic-slug: `tapestry-explorer-finish`*

This block finishes the frame and then checks the whole Explorer. Story 25 adds the list panel and the preview panel, so a reader moves along a table and looks at one row without leaving the page. Story 26, the terms panel and the hints for a reader who has never met the brief's terms, waits for a later phase (D58). Story 27 adds the page for a graph the Explorer cannot read. Beyond that, stories 27 and 28 run as checks across every screen of Blocks 1 to 4: every part's three designed states, Light and Dark, a narrow window, the keyboard and assistive technology.

---

## Story 25: The list panel and the preview panel

**PRD section(s):** §5.18
**Persona(s):** The Owner Organizing Their Graph; The Builder Checking the Graph; The Owner Who Is Not a Developer
**Block:** Panels, terms and the finish
**Suggested epic-slug:** `tapestry-explorer-finish`

**Description:** A reader moves along the rows of a table in a list panel at the left and reads a short summary of a row, or of a part of a picture, in a preview panel at the right, without leaving the page.

**Acceptance criteria:**
- [ ] A reader who opens a name from a table sees the list panel at the left of the page. Its head names the table as "{concept} · {table} · {choice}" (X191), with the choice only while a filter choice is on, as in "dog · Elements · Fails". "Close" stands beside the head, with the accessible name "Close the list" (AN6). The panel has its own filter box and lists the table's rows as links, 25 at a time, with "Previous 25" · "Next 25" (X192) when the list holds more than 25 rows. A row shows its name on up to two lines, and a relationship row shows the node it runs from, the type and the node it runs to on three lines. The row of the page in view is plain text with "You are here" (X20). The panel holds no table, description, mark or count.
- [ ] With the list panel open, a reader who chooses another row sees that row's page, and the last step of the trail changes to it (B13 rule c). On the owner's instance on 2026-12-08, the trail Whole graph › Concepts › custom nip › Elements › Decentralized Lists becomes Whole graph › Concepts › custom nip › Elements › Decentralized Concepts. The list keeps the table's filter, sort and page, and the new page keeps the reader's tab where it has that tab. A word opened from the list panel of a concept's table opens seen from that concept (B11).
- [ ] The toggle "Show list" · "Hide list" (X16) stands first in the context row whenever the route holds a table step. It is absent in "Advanced" (X126), on the results page and on the tables themselves. "Hide list" or "Close" closes the list panel, and "Show list" opens it again. A page opened with no route, such as from a search result or a short address, has no list panel. An address opened fresh shows both panels closed, and a shared link whose route holds a table step shows the toggle. With both panels open, a table scrolls sideways inside its card. In a window from 760 to 1280 px wide, a panel opens over the page whenever the page would keep less than 640 px beside it.
- [ ] A reader who presses "Preview" (X69) at the end of a table row, or selects a node or a line in a picture, sees the preview panel at the right: the kind word, the name, "Close", a short summary and "Open" (X194). "Open" is the one filled control of the page, and it opens the thing's page. Any move to another page closes the panel. The panel holds no table, picture, JSON viewer or tabs.
- [ ] The preview of a table row holds the summary that B14 gives for its kind. A concept: "Names" (X93), the description cut to six lines, the three counts and the reading of "Sits under" (X86). A concept header with no superset: "No superset in this graph" (X92) and X100. A word: its kind line, its description, its mark for the concept of the table it came from with the first reason, and "Directly in these sets" (X102). A set: "Sits inside" (X147), the count of elements directly in it and the count of sets inside it. A property: "JSON type", "Required" and "Takes its values from" (X150). A relationship: "From", the type and "To" (X159), with the plain sentence for the type where one exists (D46). A tag node: "Type", the first 300 characters of the value and "Belongs to" (X162). A change entry: "When", "Operation" (X163) and how many nodes it touched. A person node: its public key cut to 8 characters. A placeholder: "Stands for" (X167).
- [ ] The preview of a selection in a picture holds the summary that B14 gives for it. A pair selected in a graph's picture shows what a concept's preview shows. A dashed line lists each relationship behind it, one row each, with its plain sentence and a link to that relationship's page, and inside a tapestry each row adds one line of X187. That preview has "Close" and no "Open". A reader who presses the button "Takes values from itself · {n} properties" (X184) sees each property, one row each, with its plain sentence.
- [ ] Each panel loads on its own and shows its designed states (B34) in Light and in Dark. While it reads, a caption stands over still skeleton bars, "Reading the rows of {table}…" in the list panel and "Reading {name}…" in the preview panel (X195), and "Close" stays. When its read fails, the panel shows "The Explorer could not read {name}." (X43) with "Try again" (X33), and "Close" stays. When the list's filter matches no row, the list reads "No row matches “{text}”." (X193) with "Clear the filter" (B34). The preview panel has no empty state.

**Dependencies:** Stories 3 and 14 must ship first because the list panel lists the rows of a concept's tables and of the Nodes table, and the preview summarizes those rows. Story 4 must ship first because a word's preview shows its mark for the concept of the table it came from, with the first reason. Story 6 must ship first because the list panel keeps the marks filter of the Elements table, and its head names that choice, as in "dog · Elements · Fails". Story 21 must ship first because a selection in the picture of a graph opens the preview. The previews in a tapestry's picture and in a concept's three pictures rest on stories 22 and 24, and "Open" leads to the pages of Blocks 1 to 3. Each of these comes earlier in the queue.

**Notes for engineering:** After round 1 of the canvas the owner chose the layout "B with A's panels": full-width pages led by a trail, with a list panel and a preview panel (D47). Round 3 draws how the panels behave, and the owner reviewed it on 2026-12-11 (D57). Both panels are among the four parts that a builder makes once and every page mounts once (PRD 5.21, design principles 14 and 15). Neither panel is part of the address (B24, design call 52), so this story adds no page and no address. The list panel shows the rows of its table as the table shows them: every author's nodes, with no mark of the author (D2). Every list takes everyone's point of view on every visit (D57). The Explorer works out a word's mark in a preview when the panel reads it. Until the mark arrives it reads "Checking…" (X104), and it never reads "Could not be checked" for a mark that has not arrived (B34, D57). Accessible names: the list panel region "List of the {table} of {concept}" (L13), "Preview {name}" (AN1), "Open {name}" (AN4) and "Close the preview" (AN5). Open questions that could change a criterion: 17 (the label "Sits under" in a concept's preview), 26 (X187 in a line's preview inside a tapestry) and 33 (a person node's preview shows the public key cut to 8 characters and no name). Screens: R3-ContextList and R3-Preview are the two parts; R3-DecentralizedLists and R3-DecentralizedListsWritten draw the list panel open; R3-ConceptsPreview, R3-GraphPicture, R3-BotTeamPicture, R3-DogPictureMain and R3-GrokBotPropertyTree draw the preview open; R3-States draws the list panel's three states. At 760 px both panels open over the page and cover it, and story 28 checks that with the rest of the narrow window (B23).

---

## Story 26: The terms panel and hints

**Status:** Deferred to a later phase (D58, 2026-12-11). The first version does not build it. When it comes, the terms live in each instance's graph, as elements of a concept, and not in the words file. The brief below stands as drafted, for that phase.

**PRD section(s):** §5.1 (the terms panel and the hints), §1 (the principle)
**Persona(s):** The Owner Who Is Not a Developer; The Builder Checking the Graph
**Block:** Panels, terms and the finish
**Suggested epic-slug:** `tapestry-explorer-finish`

**Description:** A reader who has never met the brief's terms reads each one explained in a terms panel, and in a hint on each label that carries one.

**Acceptance criteria:**
- [ ] A reader who presses "What the terms mean" (X4), in the top bar or in the account menu of a narrow window, sees the terms panel float over the right of the page under the same title. Its first line reads "The Explorer only reads. It changes nothing in the graph. You change your graph on the product's other pages, or an agent does." (X7). "Close", with the accessible name "Close what the terms mean" (L5), or Esc closes the panel. Opening and closing it leaves the page's address as it was.
- [ ] The panel lists every term in its fixed order, T1 to T32, then T52 and T53, then T33 to T51, in two columns. Each term shows its name, its sentence and its example, as in Concept with "A category of words." (T3) and the example "dog". Under the entry for Word a block across both columns holds the title "How the Explorer tells a word" (W1) and the four lines T2a to T2d. The panel never scrolls.
- [ ] A term whose example the graph in view does not hold shows "None in this graph yet." (T-none) in the example's place. On the owner's instance on 2026-12-08 that holds for Tier 3, custom (T28), Brain (T32), Other (T53) and Tapestry JSON (T45). The five terms that carry no example, T30, T42, T48, T49 and T51, show no example line.
- [ ] A hint stands on each label that B1 lists, wherever the label appears: every column heading that is a term; "Seen from" (W2); "Validation nodes" (X130); the tier name in a tier line; the three marks in the filter of the Elements table (X103); "Word types, from this word's own JSON" (X136); "tapestryKey" (X199); the names of the three places in "Advanced" (X205); "Author on record" (X199); and "In by" (X173). Each shows its term with a dotted underline. No other label carries a hint, and the name of a kind at the head of the graph picker's right pane is a plain heading (B3).
- [ ] Pressing a term, or pointing at it, opens its hint: the term, its sentence, then "Example: " (X19) and the example where the term has one. Esc closes it. On the page of Decentralized Lists, the hint on "Seen from" holds the sentence of T19 and the example "Decentralized Lists, seen from the concept **custom nip**." In a column heading the term and the sort are two buttons, so pressing the term opens its hint and leaves the sort as it was. A hint on a column heading opens clear of the table's scroll box.
- [ ] On every screen, a label that names one of the brief's terms uses it exactly: Node, Relationship, Word, Concept, element, set, superset, property, core nodes, concept header, JSON Schema, Validation node, Graph, tapestry, brain, and Tier 1, Tier 2 and Tier 3 with "generic", "schema-driven" and "custom" (T26 to T28). Labels and sentences write the owner's storage terms exactly: tapestryValue, Tapestry LMDB, tapestryKey, json tag node and Tapestry JSON. "json tag node" (X205) always carries the word "node".
- [ ] The terms panel and the hints have no reading state and no failure state, because their words are fixed (B34). The terms panel's one state with nothing to show is "None in this graph yet." (T-none) in the place of an example. A hint has no state with nothing to show. Both show the same words in Light and in Dark.

**Dependencies:** Story 1 must ship first because the link "What the terms mean" (X4) stands in its top bar. The hints stand on labels that stories of Blocks 1 to 4 add, and each of those comes earlier in the queue.

**Notes for engineering:** The owner's brief sets one rule for every screen: "Plain language first; technical detail one step away." It holds for both main user profiles (D19). The owner kept the third profile as a test: "would someone who has never met the terms get through each step?" (D20). Making that test a must-ship line is the product team's call, which the owner confirmed on 2026-12-11 (D57). As drawn, option (a) holds: the brief's terms stand in labels, and the terms panel and the hints explain them. The ban on some of these terms stays with the Second Brain product (design call 32). If the owner chooses option (b), every label that holds a term Second Brain bars changes. A term with a hint is a button, and a column heading holds two buttons (design call 33). The owner kept design calls 32 and 33 (D57). The terms table is section 3.2 of the words file, and its examples come from the owner's instance on 2026-12-08. On any graph in view that does not hold a term's example, the term shows T-none (words file, section 3.2). W1 and T2a to T2d state the product team's reading of D39 as the Explorer's own (design call 13, D57). T19 explains "Seen from", a label the owner kept (D57). T32 explains Brain, whose stricter rules no document states yet (open question 46). The hint on "In by" takes its own words, X174. The words file holds no hint sentence for "Author on record", so a builder gets it from the product team, as the words file asks for any missing word. The terms panel and an open hint stay out of the address (B24, design call 52), so this story adds no page and no address. At 760 px the panel takes the full width of the content, and story 28 checks it there. No screen draws a hint open over a table. Screens: R3-Terms and R3-Hint.

---

## Story 27: The page that cannot read the graph, and every part's three states

**PRD section(s):** §5.19
**Persona(s):** The Builder Checking the Graph; The Owner Who Is Not a Developer
**Block:** Panels, terms and the finish
**Suggested epic-slug:** `tapestry-explorer-finish`

**Description:** A page that cannot read the graph shows a failure panel in place of its content, and every part of every page shows its designed state while the Explorer reads, when its read fails and when it has nothing to show.

**Acceptance criteria:**
- [ ] When Neo4j does not answer as a page opens, the page keeps its frame, the top bar and the context row, and shows a failure panel in place of its title and content (P15): "The Explorer could not read the graph." (X30), "Neo4j did not answer." (X31) and "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard." (X32), with "Try again" · "Show details" (X33). When the read ran out of time, the panel reads "The graph took too long to answer. Try again." (X34). "Show details" opens the technical message, which names no host, no path and no key. "Try again" reads the graph again and opens the page once Neo4j answers.
- [ ] While the Explorer checks who the reader is, any address shows the top bar and "Checking who is signed in…" (X21), and nothing of the graph loads. If that check fails, the page shows "The Explorer could not check who is signed in." (X212) with "Try again". A reader signed out during a visit sees "You are signed out. Sign in again and you will come back to this page." (X29) and "Sign in" (X28) alone in the main area, in the look of a refusal: the context row goes, and the top bar shows no role line. After sign-in the same address opens. While the Explorer reads a whole page, the top bar and the context row stay, and "Reading {name}…" (X85) stands as the page's main heading over a still skeleton. Assistive technology announces it as a status.
- [ ] Every part that B34 lists reads on its own. While it reads, a caption says what the Explorer is reading over skeleton bars that stand still, as in "Reading the concepts of this graph…" (X85), "Searching {graph}…" (X57), "Drawing the picture of {name}…" (X189) or "Reading the {place}…" (L15). One bar stands alone, with no caption, where it holds the place of one late value in a part that already shows: each count and "Sits under" in the Concepts table, each count of a filter choice, each count in the graph picker, and the record on a relationship's page. Where the reading state is one value or one line, words stand in its place and no bar shows: X21, "Checking…" (X104), "Working out which view to show…" (TL6), "{8 characters}… reading the name…" (X145), a trail step's key cut to 8 characters, and "Comparing…" · "Waiting for {place}" (X210). Wherever a mark stands, a mark that has not arrived reads "Checking…" (X104). "Could not be checked" (W3) appears only for a check that ran and reached no answer (D31).
- [ ] When the read of one part fails, the failure sits inside that part, and the rest of the page stays readable. It says what the Explorer could not do and offers "Try again" (X33), which repeats that part's read alone. A picture that fails offers its table instead, with the link "Open {table}" (X45). The failures read, for example: "The Explorer could not read {name}." (X43) in a table's card, a card of a concept's overview or a panel; "The Explorer could not run the search. The graph did not answer." (X42), with the typed words kept; "The Explorer could not read the list of graphs. The graph in view stays as it was." (X44); "The Explorer could not draw this picture. {table} holds the same content." (X45); and on a stored place in "Advanced", "Holds · not read" (X211) with X46 or X47, while "Compared" (X205) reads X48. When the browser refuses "Copy key" or "Copy link", "Could not copy. Select the text and copy it yourself." (X15) stands beside the button.
- [ ] A part that already shows something keeps it when a later read fails. A table keeps its rows while the next page, a sort or a filter reads: its total line reads "Reading rows {a} to {b}…" (X77), and "Previous" · "Next" (X71) do not respond. If that read fails, the rows stay under the strip "The Explorer could not read the next rows. The rows below are the last ones it read." (X35) with "Try again". A cell the Explorer could not read keeps its words, "Not counted" · "Not read" (X40) or "name not read" (X41), under a strip with X43 and "Try again". Over the Concepts table that strip names "the counts" (B34). When the marks of the Elements table fail, each cell whose mark did not arrive reads "No mark" (X39), and "The Explorer could not work out the marks." (X36) with "The rows are complete. Only the marks are missing." (X37), or X38 when some marks arrived, offers "Try again".
- [ ] A part with nothing to show says what the Explorer lists there, and offers a control where one leads somewhere useful: "Clear the filter" (B34) under X80, X81 or X193; "Search the whole graph" (X59) under X58 inside a tapestry; "Open Properties" under X120. Places that hold one sentence and no control read their own words, such as "No brains yet." (X61) and "No tapestry lists this concept." (X98). An empty Concepts table reads "No concepts yet." with its body (L16), and an empty Nodes table reads "No nodes yet." with its body (L17). An address whose node the graph does not hold opens the not-found page (P14): X49, X50 and X51 with "Search the whole graph" and "Go to Concepts", under the trail "Whole graph" (X8).
- [ ] A reviewer works through the table under B34 part by part. For each part, on a page that shows it, the reviewer brings about each of its three states and sees the words that row gives, in Light and in Dark. Where no screen draws a state, the words of B34 and the looks on the sheet R3-States are the reference.

**Dependencies:** Stories 1 to 24 must ship first because this story checks the three states of every part they add. Story 25 comes earlier in the queue, and its panels fall under the same check. Story 26 waits for a later phase (D58).

**Notes for engineering:** Round 2 of the canvas drew none of these states. The owner chose a third design round to draw them (D10), and round 3 drew them on 2026-12-09. The owner reviewed round 3 on 2026-12-11 and kept design calls 83 (places with one sentence and no control), 84 (reading states made of words), 85 (L16 and L17), 86 (a reader signed out during a visit) and 90 (a cell keeps its words under a strip) (D57). Each earlier story's last criterion covers the parts it adds, and this story checks the whole against B34. P15 is the one page this story adds. It stands in place of the title and content of the page that its address names, so it takes no address of its own. The Explorer reads the graph in Neo4j and the Tapestry LMDB beside it, and reads no relay (PRD 7.1). So when Neo4j does not answer, the Explorer shows P15 and reads nothing in its place. A Tapestry LMDB that does not answer fails one place in "Advanced" alone (X46). The search panel and the results page carry their own failure, X42 (B15). Assistive technology announces a failure panel as an alert and a reading caption as a status (design guide, the failure panel and the skeleton). No failure uses a phrase that the style guide forbids for failures. Three parts hold looks that no page mounts: the list panel's reading, failed and empty looks, and the reading and failed looks of the preview panel and of the graph picker. The Explorer works a mark out when the reader opens the page and keeps none (D57). Screens: Row I (R3-LoadingConcepts, R3-LoadingWord, R3-LoadingPicture, R3-FailureGraph, R3-FailurePart, R3-NotFound and R3-FilterNothing), with R3-ElementsChecking, R3-EmptyConcept, R3-SearchNothing, R3-PickerBrain and R3-States; in Dark, R3-DarkLoading, R3-DarkFailurePart and R3-DarkEmptyConcept. Row I's two other screens, R3-TrailRules and R3-NarrowConcepts, belong to stories 7 and 28.

---

## Story 28: Appearance, a narrow window, keyboard and accessibility

**PRD section(s):** §5.20, §5.21
**Persona(s):** The Owner Organizing Their Graph; The Builder Checking the Graph; The Owner Who Is Not a Developer
**Block:** Panels, terms and the finish
**Suggested epic-slug:** `tapestry-explorer-finish`

**Description:** Every screen reads the same in Light and in Dark, holds in a window down to 760 px wide, and works by keyboard and with assistive technology.

**Acceptance criteria:**
- [ ] A reader who chooses "System", "Light" or "Dark" under "Appearance" in the account menu (B1) sees every screen in that look, and "System" follows the device. Dark holds the same pieces in the same places, with the same words and the same states. Four things change: the page takes the design system's Dark values, a picture's lines take their Dark color, a floating thing takes a 1 px muted edge in place of its hairline, and the top bar shows the white wordmark. The top bar, the list panel, the preview panel and the graph picker look and behave the same on every page that shows them, and each takes the appearance of its page.
- [ ] On every screen, in Light and in Dark, text under 24 px meets a contrast of 4.5:1. The edge of an input, the shape in a mark, a focus or selection outline and a line in a picture meet 3:1. One accent color marks every control and nothing a reader cannot press. Only a "Fails" mark and a failure panel are red. The three marks differ without color: "Passes" is a tint pill with a filled circle, "Fails" a solid pill with a filled diamond, and "Could not be checked" a hollow pill with a ring, each with its word (W3). Words name every action, and the only drawn shapes are the disclosure triangle, the graph mark and the three mark shapes.
- [ ] In a window 1440 px wide a page is at most 1280 px wide, with 24 px of padding at each side, and a wider window does not widen it. Tables and pictures use the full content width, and reading text and field lists use 768 px. A window under 760 px keeps the narrow layout at 760 px wide and scrolls sideways. At 760 px the content is 712 px wide, both panels open over the page, every control stays 44 px high, and the narrow window hides nothing: every control and every value of the wide page stays reachable.
- [ ] In any window under 1024 px wide, every page takes the narrow layout (B23). The top bar keeps the wordmark, "Explorer" (X1), the role line and the account button, and the web address moves into the account menu. The context row wraps to two lines, and the trail shows its first step and its last two, with "… {n} more" (X17) between them. Tabs wrap. The switch, or the line in its place, takes its own line under the title. The graph picker and the search panel take the full width. Tables scroll sideways inside their cards, field lists stack each label over its value, "Advanced" stacks its cards, and pictures keep their controls.
- [ ] Every action has a visible control, and no one-key shortcut exists. Tab reaches every control in reading order, in a picture the nodes in name order and then the lines. Esc closes a floating thing: the graph picker, the search panel, the account menu or the open menu of the switch. One floating thing is open at a time. Scroll zooms a picture only after the picture has focus. A change of state is instant, and skeleton bars stand still. The browser's Back and Forward follow the addresses (B24).
- [ ] Focus shows on every control as a 2 px outline in the accent, 2 px off the control, on every ground in Light and in Dark. Every control is 44 px high, with one exception: a link inside a sentence. Controls in a row stand 8 px apart. In a table, targets of 44 px can touch, and a table row is 48 px high. A control that opens another page is a link, a control that changes the page in place is a button, and no link or button sits inside another. Each line a reader can select in a picture carries a clear control named for the line. One line under each picture names the table with the same content: "{table} holds the same content as a table." (X188) with "Open {table}".
- [ ] Every input has a visible label and no placeholder text. Each page has one main heading and one main region. The trail is a navigation landmark named "Where you are" (X12), the tabs a navigation landmark named "Tabs of {name}" (L4), and no two landmarks of one kind share a name. A control whose visible word repeats on a page carries the accessible name that AN1 to AN11 give, as in "Preview {name}" (AN1). Every graphic has a name or is hidden as decoration. Every check of this story holds on each page type P1 to P15 and in each state that B34 gives, in Light and in Dark.

**Dependencies:** Stories 1 to 24 must ship first because this story checks every screen they add. Stories 25 and 27 come earlier in the queue, and their panels and states fall under the same check. Story 26 waits for a later phase (D58).

**Notes for engineering:** The owner's brief asks for a choice of system, light and dark appearance, desktop first at 1440 px, a page that holds in a narrow window, and no effort on phone layouts. D10 put Dark into round 3, which drew twelve Dark screens, among them R3-DarkConcepts, R3-DarkRover, R3-DarkPhysicsPicture, R3-DarkPickerOpen, R3-DarkFailurePart and R3-DarkTopBarMenu. R3-Marks draws the three marks in both appearances, and R3-States draws the focus outline once. R3-NarrowConcepts and R3-NarrowRover draw the narrow layout at 760 px. No screen draws five rules of B23 at 760 px: a concept's seven tabs on two lines, the picker and the search panel at full width, a panel open over the page, "Advanced" with its cards stacked, and a picture. The words of B23 bind there. No screen draws the window at 1024 px. The change at 1024 px and the floor at 760 px are design call 87, which the owner kept, naming a layout for phones for a later phase (D57). The role line in the narrow top bar and the web address in the account menu follow design call 25, which the owner kept (D57). No motion and no one-key shortcut are design call 35. The design system's mounted button and card keep their own 180 ms change on hover. The design system's own focus ring is cyan and measured 1.45:1 on a Light card, under the 3:1 an outline needs. The outline in the accent, the hand-built pieces and the Explorer's own tokens stand, as gaps for the design system to fix later (D57; design principles 12 and 13; design calls 69, 70 and 78). Words stand in place of pictograms in the top bar and the account menu (D57, design call 10). On 2026-12-08 the product team's script measured every pair that carries a contrast limit against the design system's tokens, and every pair passed in Light and in Dark. Muted text sits on a card and on no other ground. Nobody has tested the Explorer with a screen reader or by keyboard, because no build exists yet. The design defines a script check for six rules: a name or a hidden mark on every graphic, a visible label on every input, real controls, no made-up control, targets 44 px high, and one main heading and one main region on each page. The accessible names AN1 to AN11, and the eleven L ids that are accessible names (L4 to L8, L10, L11, L13, L14, L24 and L25), stand in section 4.8 of the words file. The owner reviewed all of this with the canvas on 2026-12-11 (D57).

---

## Sequence summary

**Block 1: Read the graph, end to end** (`tapestry-explorer-read`)

1. **Open the Explorer and see every concept** (the end-to-end proof: sign-in, the role check, a read of the whole graph with counts that follow D7).
2. **The Concepts table in full** ("Sits under", the concept headers with no superset, the filter choices, and the rules every table shares).
3. **One concept** (its overview and five tables).
4. **One word: each mark and its reason** (the strict reading, three marks, a reason and a line under each).
5. **One word: its fields at its tier** (Tier 2 when it passes, Tier 1 otherwise).
6. **The failing words of a concept** (marks in the Elements table; the Builder's check is demoable).

**Block 2: Follow how it connects** (`tapestry-explorer-connections`)

7. **Addresses that carry the route, the trail, and "Copy link".**
8. **Opening a node from its tapestryKey, and Not found** (the link an agent hands over).
9. **"Seen from".**
10. **Links by key in a word.**
11. **A word's Relationships tab.**
12. **A set, a property, a JSON Schema node and a graph node.**
13. **A relationship's page.**

**Block 3: Every node, and Advanced** (`tapestry-explorer-nodes`)

14. **The Nodes table** (every node, by label).
15. **A node that is not a word.**
16. **Nodes outside every concept.**
17. **Advanced: "Neo4j properties".**
18. **Advanced: "Stored JSON"** (the three places, and "Compared").

**Block 4: Search, tapestries and pictures** (`tapestry-explorer-search-tapestries`)

19. **Search and the results page.**
20. **The graph picker.**
21. **The picture of a graph.**
22. **A tapestry as the graph in view, and its page** (success measure 4 can be tried).
23. **The edge of a tapestry.**
24. **One concept's three pictures.**

**Block 5: Panels, terms and the finish** (`tapestry-explorer-finish`)

25. **The list panel and the preview panel.**
26. **The terms panel and hints.** Deferred to a later phase (D58).
27. **The page that cannot read the graph, and every part's three states** (a check across every screen).
28. **Appearance, a narrow window, keyboard and accessibility** (a check across every screen).

**Deferred to later phases (not in this queue):** placing a new idea in a concept and moving an idea between concepts, making a concept or a tapestry, changing a tapestry's members and integrations, ENUMERATES changes, editing a word's stored JSON, making a link by key, and bringing every concept of words under the concept word (Phase 2); a list of what changed lately (Phase 3); a public page to show and teach a tapestry (Phase 4); the other kinds of graph in the picker, brain graphs and Tier 3 views (Phase 5); the shared deployments that have customers (Phase 6); retiring today's pages (a phase with no place in the order yet); a node that stands for a file, such as an image (no phase yet). The PRD's section 8.3 gives each with its decision.

---
---

# Stories Queue: Second Brain *(consumed, retained for history)*

**Slug:** second-brain
**Date:** 2026-07-21
**Source PRD:** `product-team/prd/second-brain.md`
**Companion guides:** `product-team/guides/second-brain-design-guide.md`, `product-team/guides/second-brain-style-guide.md` (+ `second-brain-wireframes.html`)
**Status:** Consumed. Promoted 2026-07-22 to `engineering-team/epics/second-brain.md`; all 8 stories Done, book closed 2026-07-25. *(stamp added 2026-12-09 with the Tapestry Explorer queue)*

8 stories across 1 block, in dependency order. Engineering should be able to demo capture-to-view after Story 1, and the full propose/decide loop after Story 6.

**Handoff note (for the engineering Product Owner):** create one epic umbrella `engineering-team/epics/second-brain.md` and a folder `engineering-team/stories/second-brain/`, then promote each story below via `/plan-feature`, referencing the PRD and guides. The queue order is the pickup order. Owner-facing copy comes **verbatim** from the style guide; the PRD's §7 Policy Constitution binds every story. Two in-flight engineering books are declared dependencies where noted and are **referenced, never re-specified**: `relationship-primitives` (armed Direction-mode run) and the future firmware clobber-protection work.

---

## Block 1 — Second Brain MVP: Capture, Decompose, Propose
*Suggested epic-slug: `second-brain`*

The delegation loop minus autonomous launch: goals live in the brain, sessions orient from them, the system proposes, the owner decides and launches.

---

## Story 1: Capture a goal and see it

**PRD section(s):** §5.1, §5.8, §6, §7.7–7.8
**Persona(s):** The Delegating Owner
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** The owner states a goal in plain words and it exists in the brain — visible in the Goals view — proving the capture-to-view path end-to-end.

**Acceptance criteria:**
- [ ] When the owner states a goal in conversation, a goal is recorded with its name, statement, origin, and capture date, and the confirmation is one plain sentence.
- [ ] The Goals view shows the goal in the tree with the standing word "captured" and its metadata, per the design guide.
- [ ] Goals recorded before this product shipped (the existing goal concept's elements) appear in the same view — the brain adopts the existing concept rather than creating a parallel one.
- [ ] With no goals, the view shows the canonical cold-start empty state, and it offers exactly one action.
- [ ] The view carries the privacy indicator line verbatim from the style guide, as an indicator, not a control.
- [ ] No owner-facing string uses a banned jargon word; standing words are the canonical set.

**Dependencies:** None.

**Notes for engineering:** The brain adopts `39998:<TA>:tapestry-owner-goal` (PRD §6) — the assistant identity is always resolved at runtime, never hardcoded (house rule; PRD §7.8). Abandonment is a dated fact, not a deletion (§7.2). The read view lives in the existing owner-gated control panel and inherits its tokens (design guide: mirror, don't invent).

---

## Story 2: Structures the brain can trust

**PRD section(s):** §5.7 (hygiene), §7.8
**Persona(s):** The Delegating Owner; The Fresh-Context Session (a session must be able to trust what it reads — traces to owner journey 4 via the read loop)
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** A hygiene check validates the goal structures against the graph's own class discipline, and the two known live defects are cleaned.

**Acceptance criteria:**
- [ ] A repeatable check inspects the goal structures and reports zero structure problems when the structures are sound.
- [ ] The two known stray membership edges (on the goal concept and its engineering-project sibling) are gone after cleanup.
- [ ] If a structure defect of the known kinds recurs, the check reports it specifically (which structure, what kind of problem), not generically.
- [ ] The cleanup does not lose any existing goal: every goal element present before cleanup is present after.

**Dependencies:** May depend on the in-flight `relationship-primitives` engineering book for single-edge cleanup operations — declare and wait; never re-implement its endpoints.

**Notes for engineering:** The defects were verified live 2026-07-21 (stray header-to-`concept-header-superset` membership edges on both work-item concepts; irregular element wiring on the goal concept). Firmware-reinstall behavior is out of scope here (operator decision, 2026-07-18) — this story cleans and detects; it does not change the installer.

---

## Story 3: Break a goal into pieces

**PRD section(s):** §5.2, §5.8, §6
**Persona(s):** The Delegating Owner
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** In conversation, a goal acquires session-sized child goals, each viable only when it has a stated deliverable and boundary.

**Acceptance criteria:**
- [ ] The owner can add child goals to a goal in conversation; each child records its own name and statement; a goal has at most one parent.
- [ ] A leaf goal with both a deliverable ("done means") and a boundary ("stays inside") shows the standing word "viable"; a leaf missing either shows "captured" with the inline hint from the design guide.
- [ ] A goal with children shows "captured" (or "achieved"/"abandoned" as recorded) — never "viable" — and is never eligible for proposals.
- [ ] The Goals view renders the nesting with disclosure, per the design guide.
- [ ] The Goal detail shows the deliverable and boundary in the owner's words, labelled "Done means" and "Stays inside".

**Dependencies:** Story 1 must ship first (goals must exist and render).

**Notes for engineering:** Decomposition position is durable intent (PRD §6): the child's parent reference is part of the goal's own record, so the structure survives regardless of how edges are materialized. If edge materialization is wanted, it depends on the `relationship-primitives` book (declared dependency; a net-new relationship type is that book's documented post-book whitelist extension — do not extend the whitelist inside this story).

---

## Story 4: Attach the world — pointers and the goal's page

**PRD section(s):** §5.3, §5.8, §6
**Persona(s):** The Delegating Owner; The Fresh-Context Session
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** Goals point at external resources — files, vault notes, nostr events, repositories, web addresses — and the Goal detail shows intent, pointers, and record on one spine.

**Acceptance criteria:**
- [ ] The owner can attach a resource to a goal with a kind, a locator, and a title; why-kept and keywords are optional.
- [ ] The pointer card renders kind, title, locator preview, and a freshness line whose wording follows the style guide ("verified N days ago" / stale / unreachable), per the design guide.
- [ ] Opening a pointer opens the resource in its native home; nothing is embedded or copied into the brain.
- [ ] Freshness standing is derived from the last-verified date; verifying a resource updates it.
- [ ] The Goal detail presents intent (statement, done-means, stays-inside), pointers, and the goal's record entries as one chronological spine, per the design guide.
- [ ] Record entries render append-only: no edit affordance exists on any record entry.

**Dependencies:** Story 1 must ship first. Story 3 is not required (a childless goal can carry pointers).

**Notes for engineering:** External Resource is a new concept following the graph's established pointer-element pattern (PRD §6). Content never migrates into the brain (§5.3); the pointer card is the whole surface.

---

## Story 5: Sessions read the brain

**PRD section(s):** §5.4, §6, §7.1–7.3
**Persona(s):** The Fresh-Context Session (traceability guard satisfied: serves owner journey steps 4–5 — the record is what the owner reviews, and what retrieval finds)
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** Every agent session orients from the brain within a bounded budget, references the goal it serves, and leaves an append-only work record on that goal.

**Acceptance criteria:**
- [ ] A fresh session can state which goals exist and which goal it is serving after a bounded orientation — without reading every goal in the brain, and at a cost that does not grow with the number of goals.
- [ ] The session's output names the goal it served.
- [ ] After a session, the goal's spine shows a work record: the session, a one-sentence standing summary, any produced resources as pointers, and at most two plain-English questions.
- [ ] Work records are dated, attributed, and append-only.
- [ ] A goal idea arising inside a session is recorded as a capture attributed to the session — it never launches anything (Policy Constitution §7.3).

**Dependencies:** Stories 1 and 4 must ship first (goals and pointers must exist for records to reference).

**Notes for engineering:** The bounded orientation is the machine persona's load-bearing tolerance — the design intent is that orientation cost stays flat as the corpus grows. The session-read loop is what makes the frozen legacy checklist stay frozen (success metric); the work record is the raw material of the future morning review (Phase 3 — do not build the digest now).

---

## Story 6: The proposal loop

**PRD section(s):** §5.5, §5.8, §7.1–7.2, §7.7
**Persona(s):** The Delegating Owner
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** The system periodically nominates exactly one viable goal with comparative rationale; the owner approves (and launches) or skips with a reason; every decision is recorded.

**Acceptance criteria:**
- [ ] A proposal nominates exactly one viable goal, with a why-now readable in ten seconds and the named runners-up it passed over, each with a one-line why-not, in the canonical register.
- [ ] The Proposal queue renders open proposals as the design guide's emphasis cards with equal-weight Approve and Skip actions.
- [ ] Approve records an approved decision with its date; the owner launches the session themselves; the proposal leaves the queue and appears on the goal's record.
- [ ] Skip requires a one-line reason before it can complete, records the skip and reason, and confirms with the canonical sentence.
- [ ] No proposal is ever decided silently: every proposal is open, approved, or skipped, and its state is visible on the nominated goal's spine.
- [ ] No numeric score appears in any owner-facing proposal copy.

**Dependencies:** Stories 3 and 5 must ship first (viable goals must exist; decisions and records share the spine).

**Notes for engineering:** The proposer's cadence and selection heuristic are deliberately unspecified product-side beyond "nominates one viable goal with comparative rationale" — the Architect chooses the simplest honest mechanism; the accumulated decisions are the calibration corpus the Phase-3 entry metric counts (agreement ≥50% over ≥15 decisions), so the decision record's completeness is the point. Proposal auto-expiry is Phase 2 — do not build it.

---

## Story 7: Teach it what matters — priority signals

**PRD section(s):** §5.6, §6, §7.6
**Persona(s):** The Delegating Owner
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** The owner records pairwise choices between goals — dated, attributed, framing-tagged — which proposals may cite but which never launch anything.

**Acceptance criteria:**
- [ ] The owner can record a choice between two goals ("solve one today: which?") with an optional one-line reason.
- [ ] Each signal records who judged, when, and the framing that produced it.
- [ ] Signals are append-only and visible on the goals they touch.
- [ ] A proposal's why-now may cite recorded signals in plain words; signals alone never cause a launch or a decision.
- [ ] Replacing the framing later leaves earlier signals interpretable (their framing tag still identifies how they were produced).

**Dependencies:** Story 1 must ship first; pairs naturally after Story 6 but does not require it.

**Notes for engineering:** The framing is a replaceable slot by design (PRD §7.6; the operator's stated epistemology). V1 ships pairwise only; no score aggregation, no ranking display — the signals are data for the future, not a feature surface now.

---

## Story 8: The brain survives — export and restore

**PRD section(s):** §5.7, §7.4
**Persona(s):** The Delegating Owner; The Second Operator (the export is also the portability seed)
**Block:** Second Brain MVP
**Suggested epic-slug:** `second-brain`

**Description:** The owner can export the brain's owner-authored content and has proven, once, that a restore reproduces it.

**Acceptance criteria:**
- [ ] An export produces a dated artifact containing the owner-authored brain content: goals (with decomposition positions), resources, signals, proposals and decisions, and work records.
- [ ] A restore drill against a scratch target reproduces the exported goals, pointers, and records, and the drill's result is journaled.
- [ ] The export completes without touching or publishing anything outward (Policy Constitution §7.4).
- [ ] Running export twice with no changes in between produces equivalent content.

**Dependencies:** Story 1 must ship first (there must be something to export). Fuller protection against reinstall-clobber is the separate firmware-protection engineering work — referenced, not re-specified; until it lands, this export **is** the protection.

**Notes for engineering:** Scope is the owner-authored second-brain content, not a whole-database backup. "Scratch target" means any environment that is not the live brain — the drill must not risk the thing it protects.

---

## Sequence summary
1. **Story 1 — Capture and see** (end-to-end proof; demoable immediately).
2. **Story 2 — Hygiene** (clean before building on the structures; may wait on relationship-primitives).
3. **Story 3 — Decomposition** (viability = deliverable + boundary).
4. **Story 4 — Pointers + Goal detail** (the one-spine page).
5. **Story 5 — Session read loop** (ends session amnesia; work records).
6. **Story 6 — Proposal loop** (the product's heart; the calibration corpus begins).
7. **Story 7 — Priority signals** (the replaceable framing, recorded only).
8. **Story 8 — Export + restore drill** (the trust floor).

**Deferred to later phases (not in this queue):** lifecycle/acceptance, review gates, tiers, expiry, launch answer, claim/lease, private mode, engineering-project merge (Phase 2); autonomous launch, charter, digest, observability (Phase 3, observability via the task-timeline book); brain search index and rounds (Phase 4); self-improvement wiring (Phase 5); local models, semantic recall (Phase 6); sharing (Phase 7).

---
---

# Stories Queue: Verified Reporters *(consumed — retained for history)*

**Slug:** verified-reporters
**Date:** 2026-06-07
**Source PRD:** `product-team/prd/verified-reporters.md`
**Companion guides:** `product-team/guides/verified-reporters-design-guide.md`, `product-team/guides/verified-reporters-style-guide.md` (+ `verified-reporters-wireframes.html`)
**Status:** Consumed — Promoted 2026-06-07 → `engineering-team/epics/verified-reporters.md`; all 3 stories shipped (book closed 2026-06-07; story 4 followed 2026-06-15). *(stamp backfilled 2026-07-02, harness sweep)*

3 stories across 1 block, in dependency order. Engineering should be able to demo the count after Story 1, and the full investigation path after Story 3.

**Handoff note (for the engineering Product Owner):** create one epic umbrella `engineering-team/epics/verified-reporters.md` and a folder `engineering-team/stories/verified-reporters/`, then promote each story below via `/plan-feature`, referencing the PRD and guides. The queue order is the pickup order. User-facing copy must use the style guide's canonical copy table verbatim.

---

## Block 1 — Verified Reporters
*Suggested epic-slug: `verified-reporters`*

The credible negative trust signal: a point-of-view-filtered count of verified users who reported the observed account, and a list of exactly who they are.

---

## Story 1: Verified Reporters count on the profile

**PRD section(s):** §5.1, §5.3
**Persona(s):** The Vetting Observer (primary); The Cautious Newcomer (House fallback behavior)
**Block:** Verified Reporters
**Suggested epic-slug:** `verified-reporters`

**Description:** Surface the point-of-view-filtered Verified Reporters count in the profile's counts row, parallel to Following / Verified Followers, as a negative-signal entry point to the reporters list.

**Acceptance criteria:**
- [ ] On a profile with one or more verified reporters under the active point of view, the counts row shows a value labelled "Verified Reporters", placed parallel to Following and Verified Followers.
- [ ] When the count is greater than zero, the value reads as a negative signal (visually distinct from the positive/neutral counts) and the whole count links to `/user/:pubkey/reporters`.
- [ ] When the count is zero, the value is shown neutrally (not as a warning) and is not a link.
- [ ] When the count is unavailable / not yet computed, a placeholder ("—") is shown, not a link, and is visually distinct from a real zero.
- [ ] While the count is loading, a dimmed/placeholder value is shown (no bare spinner).
- [ ] The count's accessible name states the number and that it opens the list (for example, "3 verified reporters. View list.").
- [ ] The count is computed under the viewer's effective point of view (personal if available, else House), the same point of view used by the other counts on the page.

**Dependencies:** None — uses the verified-reporter count that already exists in the data layer. (The link target page is delivered in Story 3; until then the link may resolve to an unbuilt/empty page. Acceptable within the epic sequence.)

**Notes for engineering:** The per-point-of-view count already exists (it is read today as `verifiedReporterCount`, point-of-view-namespaced, and already rendered as a trust card in `ui/src/pages/BrainstormProfile.jsx`). This story *elevates* it to a count-link in the existing `.bsp-counts` row, mirroring the Following count-link pattern. Negative signal = the existing `--red` token (the app already encodes "report" as red, e.g. the Report action button). Place it to match Verified Followers' treatment **as it exists at build time** (PRD §11 decision 1: match the staging reference, a count-link). No per-count point-of-view marker — that is deferred (PRD §8.3 / §11 decision 5). Route target is `/user/:pubkey/reporters` (PRD §11 decision 2).

---

## Story 2: Verified reporters membership data

**PRD section(s):** §5.2, §6, §7
**Persona(s):** The Vetting Observer
**Block:** Verified Reporters
**Suggested epic-slug:** `verified-reporters`

**Description:** Provide the set of verified users who reported a given account, resolved under the viewer's point of view, so the list and count agree.

**Acceptance criteria:**
- [ ] Given an account and a point of view, the capability returns the set of users who filed a NIP-56 report against that account and are verified within that point of view.
- [ ] Reporters who are not verified within the point of view are excluded (unverified / sybil reporters do not appear).
- [ ] Each returned reporter includes enough identity to display and weigh them: an identifier and the credibility (Rank) metric.
- [ ] The size of the returned set equals the verified-reporter count shown for that account under the same point of view.
- [ ] When the viewer has no calculated point of view, the set is resolved under the House (default) point of view.
- [ ] When the account has no verified reporters under the point of view, an empty set is returned (not an error).

**Dependencies:** None strictly (it is the data capability), but it must ship before Story 3, which consumes it.

**Notes for engineering:** This is the net-new data need identified in PRD §7 — the *count* exists already, but the *membership* (the identities behind it) does not yet. It must use the **same** verified / point-of-view definition that produces the existing count, so count equals list length (AC4 and PRD success metric 1). Mirror how the follows / verified data is computed and exposed (see `src/api/grapevineInteractions/` and the `useGrapevineFollows` hook the follows list uses). All NIP-56 report types are counted together (single pot — no type filtering this release). Reporter identities are public NIP-56 events; no privacy special-casing (PRD §7).

---

## Story 3: Verified Reporters list page

**PRD section(s):** §5.2, §5.3
**Persona(s):** The Vetting Observer (primary); The Cautious Newcomer (point-of-view attribution)
**Block:** Verified Reporters
**Suggested epic-slug:** `verified-reporters`

**Description:** A dedicated page at `/user/:pubkey/reporters` listing which verified users reported the account, ordered by credibility, with explicit point-of-view attribution.

**Acceptance criteria:**
- [ ] Navigating to `/user/:pubkey/reporters` shows a page titled "Verified Reporters", with a back link to the profile and the description "Verified users who have reported this account."
- [ ] The page lists the verified reporters for that account under the viewer's point of view, with default columns picture, name, and Rank, sorted by Rank descending.
- [ ] Selecting a reporter navigates to that reporter's profile.
- [ ] The list length equals the count shown on the profile for the same account and point of view.
- [ ] The page always states whose point of view is in effect — "Relative to your web of trust." (personal) or the House line (fallback) — and an "About this data" control explains the data is computed locally and that counts are personal, with no single global number.
- [ ] When there are no verified reporters, the page shows the designed empty state ("No verified reporters. No one in this web of trust has reported this account."), not a blank and not an error.
- [ ] While loading, a skeleton of the table is shown; on failure, a helpful message with a retry control is shown (never "Something went wrong").

**Dependencies:** Story 2 must ship first — the page renders the membership data that Story 2 provides. Pairs with Story 1 (the count links here), but does not require Story 1 to function.

**Notes for engineering:** Mirror `ui/src/pages/BrainstormFollows.jsx` (the `DataTable`, the search field, the Columns toggle, the `InfoPopover`). Register the route in `ui/src/App.jsx` parallel to `/user/:pubkey/follows` (PRD §11 decision 2: `/reporters`). **Default sort is Rank descending** — deliberately different from the follows list's sort — so the most credible reporters surface first. Search by name / npub. Optional hidden-by-default columns may include npub and Hops. Use the "Rank" label (PRD §11 decision 4). All user-facing strings come **verbatim** from the style guide's canonical copy table. The flag / information / lock glyphs are inherited UI iconography, not copy (PRD §11 decision 3). Extend the "About this data" popover with the no-global-view sentence. *Stretch (PRD §8.2):* a reporter's report timestamp as an optional, hidden-by-default column — only if cheap; not required.

---

## Sequence summary
1. **Story 1 — Verified Reporters count** (independent; demoable immediately on existing data).
2. **Story 2 — Membership data** (the net-new data capability; unblocks Story 3).
3. **Story 3 — List page** (consumes Story 2; completes the investigation path and the count's link target).

**Deferred to later phases (not in this queue):** report-type breakdown (Phase 2); pile-on resistance (Phase 3); self-view privacy controls, web-of-trust education, and the shared counts-row point-of-view indicator (Phase 4); moderator / transaction-vetting surfaces (Phase 5).
