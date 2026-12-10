# Story 2: The Concepts table in full, and the rules every table shares

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#2), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 2. The queue order is the pickup order.
**Depends on:** `tapestry-explorer-read` #1, which is Done and on staging. This story completes the table that story opens.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.5 (the Concepts table), §5.10 (a concept header with no superset, for its row in the table), §5.19 (the states of a table that already shows rows, and what "Try again" repeats), and §6 (Concept and Count)
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P1 (the card's filter choices, filter box, total line and pager), B4 (the rules every table shares), B5 (the Concepts table in full), B24 (a table's filter text, filter choice, sort and page in the address; the rest of B24 comes with later stories), B34 (the counts and "Sits under", the counts of the filter choices, a table that already shows rows, and a filter that matches nothing), and the pieces Table card, Choice button, Input with its label, Skeleton with its caption, Failure panel and Nothing to show. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it). Screens R3-Concepts, R3-ConceptsPage2, R3-ConceptsOutside, R3-FilterNothing, R3-NarrowConcepts and R3-DarkConcepts. Where no screen draws a state of a part this story adds, such as "Sits under" while it reads or after it fails, a table that reads its next rows, a table of one page and "Go to page" at work, the words of B34 and the looks on the sheet R3-States bind.

## Background

Story 1 opened the Explorer on the first, plain form of the Concepts table: every concept with a superset, by name, with its counts of sets, properties and elements, on one page. This story completes that table.

It adds the fifth column, "Sits under", which says where each concept sits in relation to the concept **word**, and four filter choices that gather the rows by it. It lists every concept header that has no superset in this graph, whoever wrote it. And it gives the table the rules that every table of the Explorer shares (B4): the description on request, sorting, the total line, paging, the filter box, and an address that carries the table's filter, sort and page. Later stories build the Elements, Sets, Properties, Relationships and Nodes tables on these rules without restating them, so this story is where the rules are built and tested first.

"Sits under" serves the first part of the owner's test in D29: a reader finds a concept that the concept **word** does not reach. On the owner's instance on 2026-12-08 no concept the owner made sat under the concept **word** (PRD §7.6). Bringing such a concept under it is a change, for Phase 2 (open question 15). The Explorer still only reads (D3).

The paths it serves (PRD §4): The Builder Checking the Graph, steps 2 and 3, where a count is off; The Owner Organizing Their Graph, steps 1 and 3; The Owner Who Is Not a Developer, step 1.

## User-facing description

As an instance's owner or one of its admins, I want the Concepts table to list every concept header my graph holds, to say where each concept sits in relation to the concept **word**, and to sort, filter and page like every table of the Explorer, so that I can find a concept outside the concept **word** or a count that is off, and come back to the same rows by their address.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. A check figure comes from that instance. Each was first read there on 2026-12-08, and read again on 2026-12-10 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **"Sits under".** Given the owner or an admin has the Concepts table open, then the fifth heading reads "Sits under" (X86), and each row's cell reads one of five. "This is the concept **word**" (X88) on the row of the concept **word**. "Under **{concept}**, then **{concept}**" (X89) for a chain that reaches the concept **word**. "Under **{concept}**. Outside the concept **word**" (X90) for a chain that stops short of it. "Under no other concept. Outside the concept **word**" (X91) for a concept that sits under no other. "No superset in this graph" (X92) for a concept header with no superset. A concept sits under another when its superset sits inside a set of the other (T16). A chain of one step reads as in "Under **word**", and each further step adds ", then **{concept}**". Each concept the cell names stands in bold, as plain text (settled at planning, Q2). When a concept sits under two concepts or more, the cell shows one chain: a chain that reaches the concept **word** when one does, the one with the fewest steps; otherwise the chain with the fewest steps up to a concept that sits under no other. Between two chains of equal length, the one whose names come first from A to Z wins. A chain never names a concept twice (settled at planning, Q3). Switching "Searching as" in the account menu changes no cell. Check figures: the row tapestry reads "Under **graph**, then **word**", and the row draft nip reads "Under **custom nip**, then **written content**. Outside the concept **word**".
- [ ] **Concept headers with no superset.** Given a concept header in the whole graph that has no superset in this graph, then it is a row of the table, whoever wrote it and whether or not it has a signed record. The row reads 0, 0 and 0 and "No superset in this graph" (X92), and nothing in it names or marks its author (D2, D41). Two concept headers that share a name are two rows. Check figures: the whole graph holds 98 rows, 92 concepts with a superset and 6 headers with none. Six names stand on two rows each, because two concept headers share each name: nostr event tagging, nostr relay, nostr user tag, tag, tag pinning and tagging with specific tag. Rows 26 to 50 hold the first three pairs (R3-ConceptsPage2).
- [ ] **Filter choices.** Given the table, then the four filter choices stand above it (X87): "All {n}", "The concept **word** and what sits under it {n}", "Outside the concept **word** {n}" and "No superset in this graph {n}". "All" is pressed when the table opens. When the reader presses a choice, then the table lists only its rows. The second choice holds the row of the concept **word** and every row whose cell reads X89. The third holds every row whose cell reads X90 or X91. The fourth holds every row whose cell reads X92. Each count counts its rows in the whole table, whatever the filter box holds, and the last three counts add up to the first. A choice whose count is 0 cannot be pressed. Each choice is a button that tells assistive technology whether it is pressed. Check figures: the whole graph reads 98, 27, 65 and 6. The brief inferred 27 and 65, and the reads of 2026-12-10 settle them.
- [ ] **The description and sorting.** Given a row whose concept has a description, then a disclosure triangle stands at the start of its name cell, named "Show the description of {name}" (AN2). Pressing it shows the description under the name, inside the name cell, and names the triangle "Hide the description of {name}". A description longer than three lines shows three lines and "…", then "Show all" (X70), which shows the whole description and then reads "Show less". A row with no description has no triangle, and a table where no row has a description keeps no space for one. Given the table opens, then it is sorted by name, A to Z. Each heading holds its term, then a sort button. The button reads "Sort" on a column that is not sorted. On the sorted column it reads "A to Z" or "Z to A" for Name and Sits under, and "Low to high" or "High to low" for Sets, Properties and Elements (X78). Its accessible name is "Sort by {column}", and on the sorted column "Sort by {column}, {state}" (AN3), and the sorted column tells assistive technology its direction. The first press on a column sorts A to Z, or Low to high, and the next press on it reverses. Sits under sorts by the words its cells read. Rows that tie keep name order, A to Z. A row with no name (X84), and a row whose value in the sorted column the Explorer could not read, come last in either direction.
- [ ] **The total line and paging.** Given a table of 25 rows or fewer with no filter, then its total line reads its count with its noun (L20), as in "3 concepts" or "1 concept". Given more than 25 rows, then the table shows 25 rows to a page with "Previous" and "Next" (X71), and the total reads "{a} to {b} of {n}" (X72), as in "1 to 25 of 98". A last page of one row reads "Row {n} of {n}" (X75), as in "Row 26 of 26". Given more than 40 pages, then the box "Go to page" (X76), with its visible label, stands after "Next". It takes a whole number, and Enter opens that page. A number past the end opens the last page. Any other entry opens no page, and the table stays as it was (design call 88). Every count and total writes its thousands with a comma, as in "29,320".
- [ ] **The filter box and the address.** Given a table of more than 10 rows, then the box "Filter these concepts by name" (X79) stands with its visible label and no placeholder text. Typing in it lists only the rows whose name holds the typed text, with case ignored, across the whole table and on every page. Typing in it, pressing a filter choice or sorting returns the table to page 1. While the box holds text, or a choice other than "All" is pressed, the total reads "{m} of {n} concepts" (X73), as in "12 of 98 concepts", and above 25 matches "{a} to {b} of {m} that match, of {n}" (X74). The address carries the filter text, the filter choice, the sort and the page. Opening that address again shows the same rows, in the same order, on the same page (B24). An address that names a choice, a sort or a page the Explorer cannot read opens that part as the table opens: "All", by name A to Z, page 1. A page past the end opens the last page.
- [ ] **What every table shares (B4).** Given the table, in Light and in Dark, then a click on a row outside its controls does nothing (design call 28). A row is 48 px high. Numbers stand right-aligned in tabular figures. The heading row stays in view while the table scrolls. A table wider than its card scrolls sideways inside the card, as at 760 px (R3-NarrowConcepts). A table with 0 rows shows its own nothing-to-show block in place of the rows, and no total line.
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. Until they arrive, each "Sits under" cell holds a still skeleton bar of 32 by 12 px, and the counts of the last three filter choices each hold one of 24 by 12 px. A "Sits under" cell the Explorer could not read reads "Not read" (X40), under the strip "The Explorer could not read the counts." (X43 with "the counts") and "Try again", which repeats the failed read alone while the names stay (PRD §5.19). A choice count the Explorer could not read is absent. A table that already shows rows keeps them while a read for the next page, a sort or a filter runs: its total line reads "Reading rows {a} to {b}…" (X77), and "Previous" and "Next" do not respond. If that read fails, the rows stay under the strip "The Explorer could not read the next rows. The rows below are the last ones it read." (X35) with "Try again", which repeats that read. A filter that matches nothing reads "No concept here has “{text}” in its name." (X80) with "Clear the filter", which empties the box. The filter row stays, and the foot is absent.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`: concept header. Each row is one concept header. This story adds the headers with no superset and each header's description.
- `39998:<SBA>:superset`: superset. Whether a header has one decides between X92 and the other four readings.
- `39998:<SBA>:set`: set. A concept sits under another when its superset sits inside a set of the other.
- `39998:<SBA>:class-thread`: class thread. "Sits under" follows it upward from a concept's superset.
- `39998:<SBA>:word`: the concept **word**. Its row reads X88, and every chain is read against it.
- `39998:<SBA>:property` and `39998:<SBA>:primary-property`, and the elements: the three counts, as story 1 gives them.

The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Bringing a concept under the concept **word** is a Phase 2 change (open question 15).
- A concept's name as a link, in the Name column and in "Sits under". Each opens the concept's overview from `tapestry-explorer-read` #3 (queue story 3), which makes both links (Q2). Until then each name stands as plain text.
- The page of a concept header with no superset (P6, B30): `tapestry-explorer-nodes` #3 (queue story 16).
- "Preview" at the end of each row (X69) and the preview panel: `tapestry-explorer-finish` #1 (queue story 25).
- The hint on a heading that names a term, and the hint T16 with "subset of": `tapestry-explorer-finish` #2 (queue story 26). Until then a heading holds its term as plain words, then the sort button.
- Search (design call 29 keeps the filter box apart from it): `tapestry-explorer-search-tapestries` #1 (queue story 19). The graph in view in the address, and the graph picker: `tapestry-explorer-search-tapestries` #2 (queue story 20).
- The Concepts table inside a tapestry, with the four choices at that tapestry's counts: `tapestry-explorer-search-tapestries` #4 (queue story 22).
- The other tables of the Explorer. Each reuses these rules in its own story.
- The rest of the narrow window (B23) and the keyboard rules (B35), beyond the table scrolling sideways inside its card: `tapestry-explorer-finish` #4 (queue story 28). The page that cannot read the graph (P15): `tapestry-explorer-finish` #3 (queue story 27).

## Open questions

**Settled at planning.** On 2026-12-10 the owner chose the Product Owner's recommendation on each:

- **The story stays whole.** It holds eight criteria, over the workflow's five. The queue approved it as one story, and its parts share one read of the graph. The seventh criterion gives B4's shared looks their own place, because later tables reuse them without restating them.
- **Q1, the check figures.** Read on the owner's instance at planning, with read-only calls (Planning evidence). Every figure of the brief holds, and the counts 27 and 65 are now read.
- **Q2, the names in "Sits under" before story 3.** Each stands in bold as plain text. Story 3 makes them links, with the names in the Name column.
- **Q3, a concept that sits under two concepts.** A chain that reaches the concept **word** wins, then the fewest steps, then the names from A to Z, and a chain stops before it would name a concept twice. On the owner's instance no concept sits under two concepts and no chain loops, so the rule serves other graphs and the tests' seeded graph.

**The Product Owner's calls where the guides are silent.** The owner accepted each on 2026-12-10:

- The counts of the filter choices count the whole table, whatever the filter box holds, so "All {n}" equals the {n} in X73 and X74.
- A choice whose count is 0 cannot be pressed.
- The first press of a sort button sorts A to Z, or Low to high. Sits under sorts by the words its cells read. Ties keep name order. A row with no name, or with no value read in the sorted column, comes last in either direction.
- The filter box matches a name that holds the typed text, with case ignored.
- An address that names a choice, a sort or a page the Explorer cannot read opens that part as the table opens.

**Engineering's, decided at Architecture:**

- **Open question 1, the reads.** The product gives no read of "Sits under" for every concept, of the concept headers with no superset, or of the counts of the filter choices. Engineering decides how to give each, and whether the Concepts table sorts, filters and pages on the server or in the page (ADR tapestry-explorer-read/0001, Out of scope). If no page, sort or filter of this table reads the graph, the criterion's states for a table that already shows rows (X77, X35) have no case in this table, and the Architect says where they are first built and tested.
- **Which node is the concept word.** The firmware concept `39998:<SBA>:word`, resolved at runtime. Another author's header named "word" is no stand-in for it.
- **A header with no superset and its counts.** The brief gives each such row 0, 0 and 0, and X100 says such a header has no sets, properties or elements here. If such a header has property nodes in this graph, the Architect brings the case back. On the owner's instance the six have none.

**The owner's, standing as drawn until answered.** The story follows each as drawn. A different answer changes the criterion named.

- **Open question 56, the owner's review of the canvas.** At that review the owner can overturn any design call this story rests on: 2 (the column "Sits under" and its filter), 14 (98 rows, the six headers and the fourth choice), 28 (a row is no control), 29 (the filter box apart from search), 30 (25 rows to a page, 48 px rows), 33 (two buttons in a heading), 35 (no motion), 85 (L16), 88 ("Go to page") and 90 (a cell that could not be read keeps its words under the strip X43). Engineering keeps the drawings in the repository at the named version that follows that review (D12).
- **Open question 17, "Sits under" or "Subset of" (design call 2).** As drawn, "Sits under". Criteria: "Sits under"; filter choices.
- **Open question 6, point of view.** Every list reads from everyone's point of view (design call 27). From the instance owner's point of view, the six headers by other authors would drop out. Criteria: concept headers with no superset; filter choices.
- **Open question 22, what the Properties count counts.** As story 1 builds it. No criterion here changes it.

## Planning evidence

On 2026-12-10 the Product Owner read the owner's instance with read-only calls, on the owner's yes: the public concept summaries and the public node read, and an admin account's `graph list-relationships` and `graph resolve`, each with `pov=everyone`. The instance does not run `graph list-concepts`. Nothing was written.

- **Rows.** The summaries answer 92 distinct concept headers, each with one superset through `IS_THE_CONCEPT_FOR`, each with a tapestryKey. The six names of the brief each name a second concept header by another author. Each of the six has a tapestryKey, no `IS_THE_CONCEPT_FOR` and no primary property, so its row reads 0, 0 and 0 and X92. Story 1's review counted 6 headers labeled `ListHeader` without `ConceptHeader` on the same day. That makes 98 rows.
- **"Sits under".** The `IS_A_SUPERSET_OF` relationships into each of the 92 supersets, followed upward: 39 supersets sit inside another concept's superset, each in exactly one, and every parent is itself a concept's superset. No chain loops. By the first criterion's rule the cells read X88 once, X89 26 times, X90 13 times and X91 52 times. The longest chain has two steps. The row tapestry reads "Under **graph**, then **word**", and the row draft nip reads "Under **custom nip**, then **written content**. Outside the concept **word**".
- **Filter choices.** 98, 27 (X88 and X89), 65 (X90 and X91) and 6 (X92).
- **Order.** In the table's name order (ADR tapestry-explorer-read/0001, Decision 1), rows 36 and 37, 40 and 41, and 43 and 44 hold the pairs nostr event tagging, nostr relay and nostr user tag, all on page 2. Rows 76 to 81 hold the other three pairs, on page 4.
- **Descriptions.** Each of the 92 has one.

## Evidence

This section records the browser run that the ADR's Implementation notes ask for. It ran on 2026-12-10 as a script in headless Chromium through Playwright, and the implementer read its screenshots by eye. A production build of the UI ran behind a fake server that answers every `/api` route the page calls. The fake holds 98 sample concepts: three with no superset, one with no name, one with a description longer than three lines, and chains of one and two steps. The run never reached an instance.

In Light and in Dark, at 1440 px:

- The table opened sorted by name with its five headings, the total "1 to 25 of 98" and the choices "All 98", 62, 33 and 3. Every body row stood 48 px plus its line. Each count cell stood right-aligned in tabular figures.
- The heading row stayed at the top of the scroll box after 400 px of scrolling inside it.
- The filter "nip" read "2 of 98 concepts" and wrote `?filter=nip`. draft nip read "Under **custom nip**, then **written content**. Outside the concept **word**".
- The triangle stood 44 by 44 px with `aria-expanded`, named "Hide the description of draft nip" once open. The description clamped to three lines, 60 of its 200 px, ending in "…" with "Show all", which opened it whole and then read "Show less".
- The filter "zzz" showed X80 with "Clear the filter", and no foot. "Outside the concept word" read "1 to 25 of 33 that match, of 98" and wrote `?choice=outside` in place, with no new history entry.
- "Next" read "26 to 50 of 98" and wrote `?page=2`. "Previous" returned to page 1 and took the page out of the address.
- Contrast: the unpressed choice's text and edge 5.67:1 in Light and 6.27:1 in Dark; the pressed choice's text 16.90:1 and 11.35:1; a sort button 5.67:1 and 6.27:1; the filter box's edge 5.01:1 and 6.66:1 on the card. The filter box holds no placeholder.
- The console showed no error apart from the fake server's 404s for routes it does not serve.

With the placement read held open, each of the 25 Sits under cells held a 32 by 12 px bar, and each of the three choice counts a 24 by 12 px bar, all `aria-hidden` and still. The three choices stood disabled. A press on Sits under read "Reading rows 1 to 25…" with "Previous" and "Next" disabled, and the table sorted when the read ended. With the placement read failing, the strip read X43 with "the counts", each Sits under cell read "Not read", and the strip's "Try again" filled them.

At 760 px, in Light and in Dark, the table kept its 1,230 px and scrolled sideways inside a box of 710 px (ADR Amendment 1, item 3). The page itself did not scroll sideways, and rows stayed 48 px plus their line.

With 1,200 rows, "Go to page" stood after "Next", its input 240 by 44 px. 7 opened "151 to 175 of 1,200", 2.5 opened no page, and 999 opened the last page, "1,176 to 1,200 of 1,200". The address `?filter=extra&sort=elements&dir=desc&page=3` opened at "51 to 75 of 1,102 that match, of 1,200", with Elements reading "High to low" and `aria-sort` descending.

The run did not set the page beside the design canvas's artboards, which this session does not open. Review round 1 confirmed the check figures over the owner's instance's reads saved at Planning.

**Review round 1's fixes.** A fresh build ran the same script on 2026-12-10, and every line of its output matched the first run's. A second script typed and pressed as the test plan's round-1 section lists:

- Typing "concept 01" with no delay between keys, and again at 40 ms a key, left "concept 01" in the box and `?filter=concept+01` in the address. A press of Home and then the right arrow put the caret after "c". Typing "x" gave "cxoncept 01" with the caret at 2, and "yz" gave "cxyzoncept 01" with the caret at 4. Deleting every letter at speed left the box empty and no filter in the address.
- On page 3, "51 to 75 of 98", a press on Sets while the counts read was held kept concept 050, 051 and 052 on screen. The total line read "Reading rows 1 to 25…", the heading read "Low to high" with `aria-sort` ascending, and the address read `?sort=sets`. "Previous" and "Next" carried `aria-disabled`, and a forced press on each changed nothing. When the read ended, the table showed page 1 sorted by Sets.
- Scrolled 438 px down page 1, "Next" opened page 2 with the box at its top.
- "Next" pressed with the keyboard from page 3 opened the last page and kept the focus, disabled with `aria-disabled`; Enter again opened no page. "Clear the filter" sent the focus to the filter box.
- At 1440 px and at 760 px, "Name" stood at 52 px, as the names did with a triangle and without one. Sits under's term started 16 px into its cell, as its words did, and the Sets sort control ended 16 px from its cell's right edge, as the numbers did. The run measured no other heading, and no table without descriptions.
- "Show all" carried `aria-expanded` false, and "Show less" true.

Blocking 3 ran on a throwaway Neo4j 2026.01.4, the version ADR 0001 measured on. The stack runs 5.26.10, so the staging deploy gives the statements their first run on it. The graph held the owner's concept structure from the Planning reads, with set links, sets and elements a script made up (ADR 0002, Measured). Both placement statements read back every row as the Planning reads give it. A warm call took 22 to 39 ms.

**Review round 2's fixes.** A fresh build ran round 1's two browser scripts again, and both gave the same output as before. A third script checked the two state fixes on 2026-12-10:

- Three keys typed in the filter box gave the address three history keys, all different. Before typing, the page's history entry held no key.
- Typing "concept 01" with no delay and at 40 ms a key, "xyz" inserted after "c" and a full delete gave the same results as in round 1.
- On page 3, "51 to 75 of 98", Sets pressed while the counts read was held, then "c" typed and deleted: the table showed page 1 in name order, the order it held, under "Reading rows 1 to 25…" and `?sort=sets`. When the read ended, it showed page 1 sorted by Sets.
- An entry added to the history beside the page, with the table mounted, emptied the box. "concept 002" typed and deleted there left the box empty. Back to `?filter=concept 002` filled the box with "concept 002" and read "1 of 98 concepts".

**On staging (2026-12-10).** The story merged into staging, and its deploy took 1 min 38 s. The smoke test passed signed out:

- staging served a new bundle that holds X87's choices, X77 and the filter box's key;
- the served API docs list `placement`, its readings and the description's two added clauses;
- the list answered 401 to a signed-out caller, as `owner-and-admins` asks;
- `/explorer/concepts` showed the sign-in prompt with no console error;
- the neighboring pages and reads answered as before.

On the owner's yes, a read-only SSH session ran `graph list-concepts` with `placement` on staging's Neo4j 5.26.10: 57 concepts, every reading and chain consistent (ADR 0002, Measured, "On staging"). No one has opened the table there as the owner or an admin yet.

**On production (2026-12-10).** The promotion, TapestryProtocol/tapestry#314, carried #309 and #310 with story 1's #298 and 19 more PRs. It was cut at `02d5821c8`, the staging commit smoke-tested after #310, and merged at 19:25:47 UTC as `acac0c9bd` after a safe verdict on the first check. Deploy run 48628039814 succeeded in 1 min 44 s. The smoke test was clean on all five tiers, signed out:

- production served the bundle staging had served, with X87's choices, X77 and the filter box's key;
- the served API docs list `placement` and its readings;
- the list answered 401 to a signed-out caller;
- `/explorer/concepts` showed the sign-in prompt with no console error.

No one has opened the table on production as the owner or an admin, and no placement read ran there.

## Deviations

These are the build's own small calls. ADR 0002's Amendments 1 and 2 hold the places where the build departs from its Decisions. The spec's place, below, departs from its Implementation notes.

- **Three test corrections at Implementation.** The Tester owns every test change, so the owner accepts or returns these at the gate into Review. Each suite's header names its correction.
  - LC9 removed a concept by cutting its superset's link. Under Decision 1 a header with no superset is still a row, so the test now removes the header node and its relationships.
  - CT8 typed "concept 00", which all 40 of the fixture's names hold. It now types "concept 000".
  - P14 and P36, story 1's page tests, read four cells in a row. They now read the fifth, Sits under, as the ADR's Testing seams ask of any page test that counts the headings.
- **A nameless concept in a chain reads X84 in plain text.** X89 and X90 set each concept's name in bold. A step with no name has no name to set, so it reads "no name of its own" in the cell's own weight.
- **Column shares.** Name takes 30%, Sets, Properties and Elements 11% each, and Sits under 37%. Story 1's 55% and 15% rules are gone. The ADR names no shares.
- **A heading keeps one line,** so a narrow column cannot break "A to Z" over three lines.
- **An open description takes the body weight** inside the row header's semibold.
- **`stripShows(rows, counts, placement)`** takes the placement as an optional third argument, so story 1's callers keep working.
- **`Parts.jsx` is its own file.** CT18 reads the Concepts table's imports, and a named export beside `ExplorerTable`'s default did not match its pattern.
- **The triangle is a CSS border shape** of `--shape-sm`, turned 90 degrees when open.
- **The Concepts table's spec lives in `ConceptsTable.jsx`.** The ADR's Implementation notes put it in `explorerConcepts.js`. Which column still reads is page state, and the spec carries it, so the page builds the spec.
- **Every table's first choice is `all`.** `arrange` and `totalLine` read the choice that keeps every row by that name, and the module's header says so.
- **The heading row's stacking order is a literal 1.** The guide's stacking orders name no layer inside a card. This is a token gap, for the book's close to carry back to the product team.
- **The scroll box keeps a row's height clear under the heading row** (`scroll-padding-top: var(--row-h)`), so the heading row never covers a control that takes focus.
- **`ExplorerTable` takes the address's key** as an optional prop, `address`. The Concepts table passes the router's `location.key`. A table that passes none keeps round 1's rule: the box follows each filter it has not seen.

## Linked artifacts

- ADR: [engineering-team/decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md](../../decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md) (accepted 2026-12-10)
- Test plan: [engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md](2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md)
- Review: [engineering-team/reviews/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md](../../reviews/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md) (rounds 1 to 3)
