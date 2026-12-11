# Story 3: One concept: its overview, its elements and its sets

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#3), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 3, "One concept: its overview and its tables". The owner split that queue story in two at planning. This story is its first half. `tapestry-explorer-read` #4 is its second half: the Properties, Core nodes and Relationships tabs.
**Depends on:** `tapestry-explorer-read` #2, which is Done and on staging and production. A concept opens from the Concepts table and its "Sits under" cells, and this story's tables follow the shared rules of B4 that story sets.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.9 (one concept, without the marks, the pictures and the three tabs of `tapestry-explorer-read` #4), §5.19 (loading, failure and nothing to show), and §6 (Concept, Set, Count)
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P5 (the head and the first three tabs), B6 (the overview, without the quiet link X99), B7 (the Elements table, without its caption CP3, its marks column and its mark filter), B31 (the Sets table), B24 (the concept and the tab in the address, beside story 2's table state), B25 (what a concept's name opens), B4 (every table) and B34 (every part's three states), with the pieces Tabs, Table card, Card, Skeleton with its caption, Failure panel and Nothing to show. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it). Screens R3-Dog, R3-DogElements, R3-DogSets, R3-CustomNip, R3-CustomNipElements, R3-JsonSchemaConcept, R3-EmptyConcept, R3-LongDescription and R3-DarkDog, with R3-DarkEmptyConcept, R3-FailurePart and R3-DarkFailurePart for the states. Those screens also draw parts that later stories add: the tabs "Properties", "Core nodes", "Relationships" and "Pictures", the marks column, the trail, "Preview" and the hints. Where no screen draws a state of a part this story adds, the words of B34 and the looks on the sheet R3-States bind.

## Background

Stories 1 and 2 built the Concepts table: every concept header in the graph, with its counts and where it sits. A reader who finds a concept there cannot yet open it. This story gives each concept a page of its own.

The page says what the concept is, how much it holds and where it sits among the other concepts. Its first three tabs come here. "Overview" holds the names, the description, the three counts, the chain of concepts it sits under and the tapestries that list it. "Elements" lists every word that belongs to the concept, with the sets each sits in directly. "Sets" lists every set under the superset, with where each sits and how many elements it holds itself. `tapestry-explorer-read` #4 adds "Properties", "Core nodes" and "Relationships".

What one concept holds follows D42 and D43: what its own graphs list, then its class thread to any depth, which brings in every set under the superset and every element in them. Each count on "Overview" equals the rows of its table and the number in the concept's row of the Concepts table (D7). The Explorer still only reads (D3).

This page carries much of the book's demo path. A reader opens a concept, sees how much it holds, and finds which concepts it sits under. Queue story 6 later adds the marks to the Elements table this story builds, and queue story 4 makes each element's name open its word page.

The paths it serves (PRD §4): The Builder Checking the Graph, steps 1, 2 and 3; The Owner Organizing Their Graph, step 3; The Owner Who Is Not a Developer, step 2.

## User-facing description

As an instance's owner or one of its admins, I want to open a concept from the Concepts table and read what it is, how much it holds, where it sits, which tapestries list it, and each of its elements and sets in a table of its own, so that I can check a concept I just built and see how it hangs together without writing a query.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. A check figure comes from that instance, read on 2026-12-10 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **Opening a concept.** Given the Concepts table, when the reader presses a concept's name in the Name column or in a "Sits under" cell, then that concept's page opens on "Overview" (P5, B25). A press on the rest of the row does nothing (design call 28). The page shows the kind line "Concept · a category of words" (K3), the concept's name as its title, and the sentence "Its elements are the words that belong to it. Its sets are named groups of those elements. Its properties are the fields those elements have." (K3). The tabs "Overview", "Elements" and "Sets" follow (X177). Each tab is a link, and the tab in view tells assistive technology that it is the current page. A row whose concept header has no superset (X92) keeps its name as plain text, because queue story 16 builds that header's page. A concept with no name of its own reads "no name of its own" (X84) as its title.
- [ ] **Addresses.** Given a concept's page, then each tab has its own address, and opening that address again opens the same concept on the same tab (B24). A press on a tab adds an entry to the browser's history, so Back returns to the tab before. Back from the concept's page returns to the Concepts table with the filter text, filter choice, sort and page it showed. The address carries each table's filter text, sort and page by the rules story 2 set, and opening it again shows the same rows on the same page. An address whose key names no node of this graph shows "No node in this graph has this tapestryKey." (X49), "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only." (X50) and the link "Go to Concepts" (X51), which opens the Concepts table. Queue story 8 completes that page.
- [ ] **Overview: names, description and counts.** Given a concept's "Overview" (B6), then the row "Names" reads "{singular} (singular) · {plural} (plural)" (X93), and the row "Description" (X93) shows the description, six lines, then "…" and "Show all" (X70), which shows the whole description and then reads "Show less". A concept with no description has no "Description" row. The three counts follow: "{n} sets", "{n} properties" and "{n} elements" (X94), or "1 set", "1 property" and "1 element" (W6), with thousands written with a comma. "{n} sets" opens the Sets tab, and "{n} elements" opens the Elements tab. "{n} properties" stands as plain text until `tapestry-explorer-read` #4 builds the Properties tab. Each count equals the number in the concept's row of the Concepts table, and the sets and elements counts equal the totals of the tables they open (D7). Switching "Searching as" in the account menu changes no count. Check figures: dog reads "dog (singular) · dogs (plural)", "1 set", "1 property" and "1 element". physics glossary entry reads "32 sets", "16 properties" and "55 elements". word reads "49 sets", "1 property" and "1,408 elements".
- [ ] **Under which concepts.** Given a concept's "Overview", then the card "Under which concepts" (X95) holds one line for each step of the chain that the concept's "Sits under" cell reads, starting at this concept and going up: "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}." (X96). Each concept's name stands in bold. Each set's name stands as plain text until queue story 12 builds the set's page, and that story makes it a link. For a concept whose chain does not reach the concept **word**, the card ends with "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this." (X97), which names this concept. On the page of the concept **word**, the card reads "This is the concept **word**" (X88). Check figures: json schema reads "The concept **json schema** sits under the concept **validation tool**: superset for the concept of json schemas sits inside superset for the concept of validation tools." and "The concept **validation tool** sits under the concept **word**: superset for the concept of validation tools sits inside superset for the concept of words.", with no X97. custom nip reads "The concept **custom nip** sits under the concept **written content**: superset for the concept of custom nips sits inside superset for the concept of written content.", then X97 for custom nip. dog reads X97 alone.
- [ ] **Tapestries that list this concept.** Given a concept's "Overview", then the card "Tapestries that list this concept" (X98) names each tapestry whose own list names this concept's header, by name from A to Z, whoever wrote it (D2). Each name stands as plain text until queue story 12 builds the page of a tapestry opened as a word (K18), and that story makes each name a link to it (settled at planning, Q1). With none, the card reads "No tapestry lists this concept." (X98). Check figures: json schema reads firmware and validation. physics glossary entry reads physics. dog and custom nip read X98's empty line.
- [ ] **Elements.** Given a concept's "Elements" tab (B7), then the table lists every element reached through the concept's sets, each once, down the class thread to any depth (D43), whoever wrote it (D2), under the headings "Name" and "Directly in these sets" (X102). "Directly in these sets" names the sets of this concept's class thread that hold the element itself: this concept's superset first when it holds the element, then the others by name from A to Z. The cell shows the first two, then "and {n} more" (X82). "and {n} more" is a text button. Pressing it shows every set in the cell, and the button then reads "Show less" (X70). Element names and set names stand as plain text: queue story 4 makes each element's name open its word page, and queue story 12 makes each set's name a link. The table sorts, filters and pages by story 2's rules (B4). "Directly in these sets" sorts by the words its cells read. With more than 10 rows the box "Filter these elements by name" (X79) shows. The total line reads "{n} elements" or "1 element" (X94, W6) on one page, and X72 to X75 as story 2 built them. Check figures: dog lists one row, Rover, directly in "superset for the concept of dogs", and reads "1 element". custom nip lists 11 rows and shows the filter box. Ten are directly in "superset for the concept of draft nips", and Decentralized Lists is directly in "superset for the concept of nostrhub nips". word lists 1,408 rows over 57 pages, with "Go to page" (X76).
- [ ] **Sets.** Given a concept's "Sets" tab (B31), then the table shows the caption "Named groups of the elements of the concept **{concept}**. The superset holds them all." (CP4) and the headings "Name", "Sits inside" and "Elements directly in it" (X121). It lists every set that the class thread reaches from the superset, to any depth, each once, whoever wrote it (D2). The superset is a row too, with the caption "superset" under its name. Only this concept's superset carries that caption. "Sits inside" names every set the row's set sits inside directly, the first two by name from A to Z, then "and {n} more" (X82), with the text button of the Elements criterion. A set that sits inside no set reads "No set" (X148). "Elements directly in it" counts the elements the set holds itself. Set names stand as plain text until queue story 12. The table sorts, filters and pages by story 2's rules. "Sits inside" sorts by the words its cells read, and "Elements directly in it" by number. With more than 10 rows the box "Filter these sets by name" (X79) shows. The total reads "{n} sets" or "1 set" (X94, W6) on one page. Check figures: dog lists one row: "superset for the concept of dogs", captioned "superset", "No set", 1. custom nip lists three: "superset for the concept of custom nips", captioned "superset", inside "superset for the concept of written content", 0; "superset for the concept of draft nips", inside "superset for the concept of custom nips", 10; "superset for the concept of nostrhub nips", inside "superset for the concept of custom nips", 1. physics glossary entry lists 32 rows over two pages.
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. While the page's first read runs, the top bar stays and the main area reads "Reading this concept…" (X85). If that read fails, the main area reads "The Explorer could not read this concept." (X43) with "Try again", which repeats it. Queue story 27 brings the failure panel P15 for a graph that does not answer. Each card of "Overview" shows skeleton lines under its title while it reads, and X43 with "Try again" when its read fails, as in "The Explorer could not read the tapestries that list this concept.". A count that has not arrived shows a still skeleton bar, and a count the Explorer could not read reads "Not counted" (X40) under the strip X43 for "the counts" with "Try again". A table's first read shows a caption over still skeleton rows: "Reading the elements of the concept **{concept}**…" or "Reading the sets of the concept **{concept}**…" (X85). A failed first read shows X43 in the table's card with "Try again", as in "The Explorer could not read the elements of the concept **{concept}**.". Each "Try again" repeats the failed read alone, and the rest of the page stays. A table that already shows rows behaves as story 2 built it (X77, X35). A concept with no elements shows "No elements yet." (X107) and "The words that belong to the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them." (X108) in the Elements table's place, with no total line. Check figure: the concept image. A filter that matches nothing reads "No {thing} here has “{text}” in its name." (X80), with element or set, and "Clear the filter".

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`: concept header. The page is one concept, named by its header, with its names and description.
- `39998:<SBA>:superset`: superset. The first row of the Sets table, and where the class thread starts.
- `39998:<SBA>:set`: set. The Sets table, "Directly in these sets", "Sits inside" and the sets that X96 names.
- `39998:<SBA>:class-thread`: class thread. The Elements and Sets tables follow it to any depth (D43). "Under which concepts" follows it upward.
- `39998:<SBA>:word`: the concept **word**. Every chain is read against it, and its own page reads X88.
- `39998:<SBA>:tapestry`: tapestry. The card "Tapestries that list this concept" reads each tapestry's own list.
- `39998:<SBA>:concept-graph`, `39998:<SBA>:core-nodes-graph` and `39998:<SBA>:property-tree-graph`: the concept's own graphs, which D42 reads.

The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Bringing a concept under the concept **word** is a Phase 2 change (open question 15, design call 63).
- The tabs "Properties", "Core nodes" and "Relationships", and the count of properties as a link: `tapestry-explorer-read` #4.
- The quiet link "Open the concept header as a word" (X99): queue story 4, which builds the word page it opens (settled at planning, Q3).
- The marks in "Elements": the caption CP3, the third heading of X102, the filter choices X103 and their states: queue story 6.
- Each element's name as a link to its word page: queue story 4. Each set's name as a link, and each tapestry's name as a link to its word page: queue story 12. The page of a concept header with no superset (P6): `tapestry-explorer-nodes` #3 (queue story 16).
- The tab "Pictures": `tapestry-explorer-search-tapestries` #6 (queue story 24). The trail and "Copy link": `tapestry-explorer-connections` #1 (queue story 7), which also sets the address grammar. The not-found page in full: `tapestry-explorer-connections` #2 (queue story 8).
- "Preview" and the list panel: `tapestry-explorer-finish` #1 (queue story 25). The hints on headings: `tapestry-explorer-finish` #2 (queue story 26). The failure panel P15: `tapestry-explorer-finish` #3 (queue story 27). The rest of the narrow window and the keyboard rules: `tapestry-explorer-finish` #4 (queue story 28).
- A tapestry as the graph in view, and its page (P4): `tapestry-explorer-search-tapestries` #4 (queue story 22).

## Open questions

**Settled at planning.** On 2026-12-10 the owner chose the Product Owner's recommendation on each:

- **Q1, the queue's gate: what a tapestry's name in X98 opens.** The tapestry opened as a word (K18, queue story 12), whose link "Read this tapestry as the graph in view" (X157) leaves the switch to the reader. B25 sends a name in any other part to that node's own page, and a link that switched the graph in view would change the scope of every table unasked. Queue story 12 lands before queue story 22, so the link works sooner. The canvas draws these names with no target. The book's close carries this answer back to the product team.
- **Q2, the split.** Queue story 3 is size XL. This story takes the overview, Elements and Sets. `tapestry-explorer-read` #4 takes Properties, Core nodes and Relationships, whose reads carry more risk. The epic's later stories move up one number each.
- **Q3, a name whose page a later story builds.** It stands as plain text until that story ships, and that story makes the link, the rule story 2 followed for "Sits under". Concept names, the counts of sets and elements, and the tabs are links now. X99 waits for queue story 4.
- **Q4, the check figures.** Read on the owner's instance at planning, with read-only calls (Planning evidence).

**The Product Owner's calls where the guides are silent.** The owner accepted each on 2026-12-10:

- "Under which concepts" follows the same one chain as the concept's "Sits under" cell, by story 2's rule for a concept under two concepts or more.
- On the concept **word**'s own page, that card reads X88.
- The page's own read reads "Reading this concept…" (X85) and fails with "The Explorer could not read this concept." (X43). The words file fills {name} in running words.
- An address whose key names no node shows X49, X50 and "Go to Concepts", until queue story 8 builds the not-found page with its second link.
- A concept with no description has no "Description" row.
- "Directly in these sets" names only sets of this concept's class thread, this concept's superset first, then by name. "Sits inside" names every set the row's set sits inside directly, from this concept or another.
- "and {n} more" is a text button that shows the whole list in the cell and then reads "Show less". The disclosure triangle stays with the description (B4). B7's "Opening the row" and its row-level form come back with queue story 6, where an open row also shows every reason.
- A press on a tab adds a history entry. A table's sort, filter and page change the address in place, as story 2 built.

**Engineering's, decided at Architecture:**

- **Open question 1, the reads.** `graph describe-concept` lists at most 50 sets and the first 10 elements, so the page needs paged reads: the elements to any depth, each once, with the sets each is directly in; the sets with the sets each sits inside directly and its count of direct elements; the chain of "Under which concepts" with the set of each step, which shares its walk with story 2's "Sits under"; and the tapestries whose list names a concept, which queue story 22 also needs. The counts come from the read the Concepts table uses, so the two agree. Each new operation moves `docs/GRAPH_OPERATIONS_CATALOG.md`, its count pins and `docs/STACK.md`.
- **The concept page's address and the tabs' addresses.** This is the first page under `/explorer` after the Concepts table. Queue story 7 later sets the address grammar, so the Architect keeps the form easy to move.
- **A key that names a node of another kind** (a word, a set, or a concept header with no superset) on a concept's address. X49 and X50 would read false there. The Architect brings the case back with a choice that shows no false sentence.
- **X85 and X43 as templates with several forms.** Story 1's words for them change shape.

**The owner's, standing as drawn until answered.** The story follows each as drawn. A different answer changes the criterion named.

- **Open question 56, the owner's review of the canvas.** At that review the owner can overturn any design call this story rests on: 27 ("Searching as" changes nothing), 28 (a row is no control), 30 (25 rows to a page), 63 (X97 states the consequence), 82 (a count equals its table's rows), 83 (X98's one sentence with no control) and 90 (a cell that could not be read keeps its words under the strip X43). Engineering keeps the drawings in the repository at the named version that follows that review (D12).
- **Open question 6, point of view.** Every list and count reads from everyone's point of view (design call 27). From the instance owner's point of view, nodes by other authors would drop out of the tables and counts. Criteria: overview counts, Elements, Sets.
- **Open question 17, "Sits under" or "Subset of" (design call 2).** As drawn, "Sits under". Criterion: opening a concept.
- **Open question 37, the source of a count (design call 82).** As drawn, each count equals the rows of its table, which D7 makes a criterion here. Criterion: overview counts.
- **Open question 15, every concept of words under the concept word.** X97 lets a reader identify and diagnose such a concept. The fix is Phase 2. Criterion: under which concepts.
- **Open question 22, what the Properties count counts.** As story 1 builds it. The Properties table that shows it is `tapestry-explorer-read` #4.

## Planning evidence

On 2026-12-10 the Product Owner read the owner's instance with read-only calls, on the owner's yes: an admin account's `graph list-concepts` (with counts), `graph describe-concept`, `graph describe-node` and `graph list-elements`, each with `pov=everyone`, and the public concept summaries. Nothing was written.

- **Counts.** `graph list-concepts` answered 92 concepts with a superset. dog read 1, 1 and 1. custom nip read 3, 5 and 11. physics glossary entry read 32, 16 and 55. image read 1, 1 and 0. json schema read 1, 1 and 92. word read 49, 1 and 1,408.
- **Names and descriptions.** dog's header names "dog" and "dogs", and its description reads "Dog is a concept.". Each of the other three sample concepts has a description.
- **Chains.** json schema's superset sits inside validation tool's, and validation tool's inside word's. custom nip's superset sits inside written content's. image's sits inside word's. dog's sits inside no set.
- **Sets.** custom nip's superset holds no element directly. The supersets of draft nip and nostrhub nip sit directly inside it, with 10 elements and 1 element directly in them. dog's superset holds Rover directly and has no set under it.
- **Elements.** custom nip lists 11 elements. Its superset holds none of them directly. dog lists Rover. image lists none.
- **Tapestries.** The concept tapestry holds 7 elements. Each tapestry's JSON lists nodes by address under `graph.nodes`. Every concept header listed there matched a concept of the 92: 56 concepts are listed by at least one tapestry. json schema is listed by firmware and validation, physics glossary entry by physics, image and word by firmware, and dog and custom nip by none.

## Evidence

**On staging (2026-12-11).** The story merged into staging as `35e6e8b03` at 02:00:33 UTC, and its deploy took 1 min 33 s. The owner merged it while the PR's CI ran, so no safe-to-merge check ran first. CI then passed on the merged head, `7706ba683`, both parts. The smoke test passed signed out:

- staging served a new bundle that holds the Overview's card titles and the Elements and Sets tables' headings;
- the served API document gained exactly `graph list-sets` and `graph list-tapestries`, 55 paths before and 57 after, and lost none;
- the four reads the story adds or changes answered 401 to a signed-out caller, as `owner-and-admins` asks;
- a concept's page showed the sign-in prompt with no console error;
- the neighboring pages answered 200, and the neighboring reads 401 signed out.

On the owner's yes, one read-only SSH session called the four reads on staging's Neo4j 5.26.10, for seven concepts. Every answer agreed with the others (ADR 0003, Measured, "On staging"). No one has opened the page there as the owner or an admin yet. The records are in the main checkout's `tmp/explorer-3/staging/`.

**On production (2026-12-11).** The promotion, TapestryProtocol/tapestry#349, was cut at `b6b63ce3b`, staging's head after this story's staging record, whose deploy was smoke-tested. Its bundle held 31 merged PRs: this story's #342 and #347, and 29 more. It merged at 03:19:06 UTC as `c29a2f0c7`, with `--match-head-commit`, after a safe verdict on the first check (03:19:03). Deploy run 48704878550 succeeded in 3 min 43 s. The smoke test was clean on all five tiers, signed out:

- production served the bundle staging serves, with the Overview's card titles and the Elements and Sets tables' headings;
- the served API document gained `graph batch`, `graph list-sets` and `graph list-tapestries`, 54 paths before and 57 after, and lost none;
- the four reads the story adds or changes answered 401 to a signed-out caller;
- a concept's Elements tab showed the sign-in prompt with no console error.

No one has opened the page on production as the owner or an admin, and none of the four reads ran on production's Neo4j. The records are in the main checkout's `tmp/explorer-3/prod/`.

## Deviations

These are the build's own small calls, each logged at Implementation.

- **Five test corrections at Implementation.** The Tester owns every test change, so the owner accepts or returns these at the gate into Review. Each suite names its correction where it stands.
  - LC4 (`list-concepts.test.js`) compared a whole row with six facts. Decision 1 gives every row `names` and `hasSuperset`, so it compares those six facts alone.
  - LP6 (`list-concepts-placement.test.js`) compared a whole placement. Decision 1 adds `steps`, so it compares `reading` and `chain`, as LP4 and LP12 do.
  - LE27 (`list-elements.test.js`) required an element to hold NODE's facts and no other key. With `sets` an element carries its sets too (ES11), so `sets` is the one key it allows beside them.
  - CW3 (`tapestry-explorer-concept-lib.test.js`) took the first quoted string of X43's "Fill slots" cell as X43's own example. That string is "the". It now takes the quoted string that names the tapestries.
  - `bodyRows` (`tapestry-explorer-concept.test.js`) wrapped a cell in an object with no `props`, so the suite's own `isHidden` threw on every table row. The wrapper carries `props`.
- **`placementGraph` reads the names in its links statement.** The links statement returns each end's key and name, so no third statement runs. The answer keeps its three keys, and each link carries its holder and the node it holds.
- **`list-tapestries` with `lists` reads every tapestry the point of view keeps,** then pages the ones that list the node. So `unread` counts the kept tapestries whose JSON the read could not parse, the same on every page.
- **`list-elements` keeps its cursor scope without `sets`,** so a cursor written before this story still reads.
- **`conceptNode` uses `list-elements`' refusal words,** and `list-elements` keeps its own lookup unchanged.
- **`docs/STACK.md` states the operations built again.** It read 50 built of 68 planned and was already behind. It now reads 56 of 76. *Note, 2026-12-11, at the merge of staging before the PR:* staging adds `graph batch`, so it reads 57 built of 77 planned, and the catalog's "At a glance" counts 77 operations and 31 graph writes.
- **Three page files beyond the Implementation notes.** `KindLine.jsx` draws the kind line both page heads share. `useTableView.js` keeps a concept table's view in its address. The Concepts table keeps its own, which also opens "All" for a choice whose count is 0. `readAll.js` holds the read hooks `useReadAll` and `useReadOne` beside the functions Decision 6 names.
- **`conceptPath` writes the key as it is.** A tapestryKey is a UUID, so it needs no encoding, and CT1 reads Decision 5's spelling.
- **A concept with a superset and no name opens from its Name cell.** The cell's X84 caption is the link.
- **The description on "Overview" clamps at six lines** through its own class, `explorer-clamp-six`. The table's clamp stays at three.
- **A failed page read or resolve read shows X43 as the page's one heading,** as X212 stands when the role check fails.
- **`ExplorerTable` shows no choice row for one choice or none.** The two concept tables pass none.
- **The address `/explorer` sends to the Concepts table once the gate opens.** Its redirect is a child route now, so it waits for the role check as every Explorer page does.

**Review round 1's fixes** add these calls. ADR 0003's Amendment 1 records what the fixes settled in its Decisions. The owner ruled to fix every finding: the two blocking and seven non-blocking ones. The review's ten Notes stay for the book's close, apart from the tenth note's `readAll.js` comment.

- **One correction to a round 1 test.** `heldBack` in `tapestry-explorer-concept.test.js` first compared each render's status regions by count. When a card's caption arrives, another card's read can finish and its region leave in the same render, so the count differs. The helper now names each region by the title of the card that holds it, or "page". It still fails on the code before the fix, where no card had a status region and the page's caption stood in its first render. The owner accepts or returns it at the gate where the review passes. The gates after rounds 2 and 3 ruled to fix every finding and settled neither it nor ADR 0003's amendments. At the gate after review round 5 and the check of its fixes, on 2026-12-11, the owner accepted it and ratified ADR 0003's Amendments 1 and 2.
- **A page file beyond the Implementation notes.** `Reading.jsx` draws a mounted card's reading state: the status region, its caption held back one render, and the three bars. The page's reading card draws its bars too. Round 2 changed what it exports (below).
- **`explorer-overview-card` is now `explorer-mounted-card`,** since the page's reading state draws the same card.
- **The page's title bar stands on the page ground,** as the Page frame gives it, though the Skeleton's rule puts bars on a card only.
- **A list of names past two stays inline text.** Its names take the button's side padding on every line they wrap to. A row whose names fit one line stands 49 px with the button: a cell of 48 px and the row's line. The line that holds the button stands 44 px and every other line 20 px, so a cell of two lines makes a row of 69 px and a cell of three lines a row of 89 px (ADR 0003, Amendment 1, item 4). In a row taller than one line, the names' first line starts under the cell's 2 px of padding, the box of its words 4 px under the cell's top, and the other cells' words stand mid-row. The book's close takes this up (round 2, Non-blocking 2).
- **`readAll.js`'s header no longer claims each address stands in one file.** The review's tenth note found the address of `graph list-concepts` in three.

**Review round 2's fixes** add these calls. ADR 0003's Amendment 2 records them. The owner ruled to fix every finding again: the blocking one, six non-blocking ones, and Notes 1 and 2. Note 3 asks nothing.

- **Each Overview card keeps its status region in every state.** `Reading.jsx` now exports `Status` and `Bars` and no default. Each card holds `Status` right after its title, and the bars while it reads.
- **`Parts.jsx` draws the links of a part with a key.** The Concepts table's `SitsUnder` and the Overview's `UnderLine` are gone, and both draw through `Parts`. This touches story 2's `ConceptsTable.jsx`; its suites pass unchanged.
- **The records name what each run stood on.** The test plan names the tree of each gate run and a log for each suite run and check it cites. Three kept no log: round 1's first suite run, round 3's run by hand of the CG15 guard, and round 4's harness-lint after its last edits. The plan names the run that repeated each with a log. Round 2's browser run records the width of each measure in its log. Round 1's browser run kept no record of its widths, and the plan says so.

**Review round 3's fixes** add no call of their own. They correct the records, three comments and a test title, and firm up three test checks. The owner ruled to fix every finding.

**Review round 4's fixes** add no call of their own. They correct three sentences of this story and the wording of the plan and the ledger row, and CG10 checks the title bar's class. The owner ruled to fix every finding.

**Review round 5's fixes** add no call of their own. They correct this story's count of round 4's corrections and its account of the runs with no log. In the plan they correct which files changed after round 4's gate run started, and they repeat two checks with a log. The review passed, and the owner ruled to fix its findings before the story ships.

**The merge of staging before the PR** brought staging's story `graph-operations-first-slice` #93, which moved `firmwareUuid` onto the installed-firmware reader. The tapestries read then found no tapestry on an instance with no installed list, as the ledger row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` foresaw. The owner ruled to add `tapestry` to the reader's table of slugs code names (ADR 0003, Amendment 3). The table is apart from the firmware's kernel of four concept headers.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md`
- Test plan: `engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md`
- Review: [engineering-team/reviews/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md](../../reviews/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md) (rounds 1 to 5, and a check of round 5's fixes)
