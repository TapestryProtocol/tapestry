# Story 1: The Nodes table

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

**Epic:** `tapestry-explorer-nodes` (#1), `engineering-team/epics/tapestry-explorer-nodes.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.14 (https://loom.brainstorm.world/t/A11.14)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 3, queue story 14. The queue order is the pickup order.
**Depends on:** `tapestry-explorer-read` #2, which is Done and on production: this table shares the head and the table rules of the Concepts table (B4). D53 (Loom A11.30), which settles which rows read "outside every concept". `tapestry-explorer-read` #5 (Loom A11.4), the word page, which a word's name opens: this story merges into staging after it (settled at planning, Q1).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.6 (the Nodes table), §6 (Node, Word, Person, Tag node, Change entry), §7.2 (everyone's point of view), and D2, D32, D39, D53, D57, D58 and D60
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P2 and B27 (the Nodes table), B4 (the rules every table shares), B24 (the address), B25 (what a name opens), B11 (the concept a word opens seen from), B34 (the states), and the pieces Table card, Choice button, Square tag, Input with its label, Skeleton with its caption, Failure panel and Nothing to show. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id, with §6.1 for the twelve labels. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2 (the PRD's header links it), kept in `product-team/guides/tapestry-explorer-wireframes/` (D57). Screens R3-Nodes and R3-NodesLabels. They also draw parts that later stories add: the trail, "Copy link", the tab "Picture" and "Preview". No screen draws L17, a table that reads its next rows, or a failed read of this table: the words of B34 and the looks on the sheet R3-States bind.

## Background

The Concepts table shows the concepts of a graph. It does not show the rest of what the graph holds: the tag nodes that hold each node's record, the change entries that graph operations write, the person nodes, the placeholders, and the headers, sets and items that no concept reaches. On the owner's instance on 2026-12-08 the graph held 29,320 nodes, and 26,301 of them were of those kinds.

This story adds the tab "Nodes" beside "Concepts" on the whole graph. It lists every node the graph holds, words and nodes that are not words alike (D32). It says what kind of node each is, which stored labels it carries and, for a word, which concepts the graph joins it to. Twelve label buttons narrow the list. The table follows the rules every table of the Explorer shares (B4), built and tested in `tapestry-explorer-read` #2. It is the first table of the Explorer too large to hold in the page, so it is also where a table that reads its rows a page at a time shows its states for the first time (B34: X77 and X35, which the Concepts table never shows).

D53 makes one kind new here. A header, a set or an item that no concept reaches is not a word: its row reads "outside every concept". So the table has to know, for each node, whether a concept reaches it. Graph rule 8, `node-has-a-concept`, reads the same thing through the class thread (`docs/GRAPH_RULES.md`). On 2026-12-08 there were twelve such nodes. Queue story 16 gives them their page.

The paths it serves (PRD §4): no path step names the Nodes table. The owner's brief lists it, D4 keeps it, and D32 decides that it lists every node. It serves The Builder Checking the Graph, who looks for what a write made, and The Owner Organizing Their Graph, who looks for what no concept holds.

## User-facing description

As an instance's owner or one of its admins, I want a table of every node my graph holds, with what kind of node each is, its labels and its concepts, which I can narrow by label, filter by name, sort and page, so that I can find any node, including the tag nodes, change entries, person nodes and nodes outside every concept that no concept page lists.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance. Each check figure comes from that instance on 2026-12-08 (PRD §5.6; Planning evidence). No test pins a figure from a live graph, and the review confirms them there.

- [ ] **The tab and its head.** Given the owner or an admin on the whole graph, then the head reads the kind line "Graph · everything this instance holds" (K1), the title "Whole graph", and a row of two tabs, "Concepts" and "Nodes" (X172's first two), named "Tabs of Whole graph" (L4). The row stands on both pages. Each tab opens its own address and adds a history entry (B24), and the tab in view says so to assistive technology. Opening the Explorer still opens "Concepts". On "Nodes" one card follows: the caption "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record." (CP2), the label buttons, the filter box "Filter these nodes by name" (X79), the total line, the table and the pager. The page's address carries the filter text, the labels pressed, the sort and the page, and opening that address again shows the same rows in the same order on the same page (B24). An address that names a label, a sort or a page the Explorer cannot read opens that part as the table opens: no label pressed, by name A to Z, page 1. A page past the end opens the last page.
- [ ] **The columns and "Kind".** Given the table, then its headings read "Name", "Kind", "Labels" and "Concepts" (X168). "Kind" reads one of six (X169). "tag node" for a node that holds one piece of another node's record. "change entry" for the record of one change a graph operation made. "person node" for a node that stands for a public key. "placeholder" for a node that stands for a signed record the graph does not hold. "word" for any other node that a concept reaches through its class thread, the concept **word** included. "outside every concept" for any other node: a header, a set or an item that no concept reaches (D53). A tag node, a change entry, a person node and a placeholder read their own kind, whatever reaches them (B20). Check figures: 12 rows read "outside every concept": six concept headers by other authors, four supersets and two other items. 3 read "placeholder" and 855 "person node".
- [ ] **Every node is a row.** Given no label pressed, then every node the graph holds is a row, whoever wrote it, and no row marks its author (D2, D32). Tag nodes, change entries, person nodes and placeholders stand among the words. Switching "Searching as" in the account menu changes no row (D57). Check figure: the first page's total reads "1 to 25 of 29,320" (X72).
- [ ] **A graph too large to list at once (D60).** Given a graph that holds more than 50,000 nodes, then no view of the table reads more than 50,000 of them. With no label pressed, the table's place under the label buttons reads "Too many nodes to list at once." and "This graph holds {n} nodes. The table lists up to {bound} at a time, so press a label that holds no more than that." (X244), with no filter box, total line or pager. Under the label buttons stands "On a graph this large, each count is every node that carries the label, so a count can include nodes the table does not list." (X246). A label button whose count is above 50,000 cannot be pressed, unless it is pressed. Pressed labels that together hold more than 50,000 read "Too many nodes to list at once." and "The labels pressed hold up to {n} nodes. The table lists up to {bound} at a time, so press fewer labels, or labels that hold fewer nodes." (X245). Pressed labels that hold no more than that list their nodes as on any graph, with the total line, the sorts, the filter box and the pager, and each read answers within the Explorer's 2 s. On a graph of no more than 50,000 nodes nothing here changes. Check figures, 2026-12-12: staging held 3,883,481 nodes, every one carrying TapestryNode, and production 175,326 carrying TapestryNode of 4,658,015. So both read X244, and on both NostrEventTag lists its nodes (3,354 on staging) while NostrUser cannot be pressed.
- [ ] **Names.** Given a node with a name of its own, then "Name" shows it. Given a node with none, then "Name" shows a worked-out name with the caption "no name of its own" (X84), by its kind (W7): "json tag node of {name}" for a tag node of type json, "{type} tag node of {name}" for any other tag node, where {name} is the name of the node the tag belongs to; "{operation} · {date}" for a change entry, its date as the words file writes one ("8 Dec 2026, 20:14 UTC"); "person {8 characters}…" for a person node, the first 8 characters of its public key; "placeholder for {name}" for a placeholder, where {name} is the name of this instance's concept header that points at it (R3-Placeholder). A word or a node outside every concept with no name reads "no name of its own" alone. A person node's row shows no person's name.
- [ ] **Labels and the label buttons.** Given the table, then "Labels" shows each stored label of the node as a square tag, A to Z, except TapestryNode, which every row carries (R3-Nodes). Above the table stand twelve label buttons, one for each stored label of §6.1 in its order, each reading "{label} · {meaning} · {count}" (X170), as in "NostrEventTag · tag nodes · 19,241". Each count counts the nodes of the whole graph that carry the label, whatever the filter box holds, and each button tells assistive technology whether it is pressed. A button whose count is 0 cannot be pressed. When the reader presses a button, the table lists the nodes that carry its label. With several pressed it lists the nodes that carry any of them. With every button released it lists every node again. Pressing or releasing a button returns the table to page 1. While a label is pressed, the total line reads the line B4 gives for the nodes that carry a pressed label, then " · nodes with {label}" for one label, "{label} or {label}" for two (X171), and "{label}, {label} or {label}" for more. Check figures: the twelve counts are TapestryNode 29,320, NostrEventTag 19,241, GraphChange 6,190, ListItem 2,933, NostrUser 855, NostrEvent 618, Property 470, Set 181, ListHeader 98, Superset 96, ConceptHeader 92 and JSONSchema 92. Pressing NostrEventTag and GraphChange reads "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange" (X171).
- [ ] **Sorting, the filter box and opening a name.** Given the table opens, then it is sorted by name, A to Z. "Name" and "Labels" each carry a sort button (X78, AN3), and "Kind" and "Concepts" carry none. No sort is by date (design call 62). By name, every node with a name of its own comes first, by its name without case, then as written. The nodes with no name of their own come after them in either direction, by their worked-out names the same way, except that change entries of one operation go by time, oldest first from A to Z (settled at planning, Q2). "Labels" sorts by the words its cell reads, and rows that tie keep name order. The filter box lists the rows whose name, or worked-out name for a node with none, holds the typed text, case ignored, across the whole table and on every page (Q2). Typing in it, pressing a label or sorting returns the table to page 1, and the total reads as B4 gives it: "{m} of {n} nodes" (X73) or "{a} to {b} of {m} that match, of {n}" (X74). The shared rules of B4 hold: 25 rows to a page with "Previous" and "Next" (X71), "Row {n} of {n}" (X75) on a last page of one row, "Go to page" (X76) since the table holds more than 40 pages, a row's description on request (AN2, X70) where the node has one, every count and total with a comma for thousands, and a click on a row outside its controls does nothing. A word's name is a link that opens its word page with no route, seen from the first concept of B11's order, as the word page picks it (B25; settled at planning, Q1). Any other row's name stands as plain text, until queue stories 15 and 16 build those pages. Check figure: filtering "Rover" lists Rover's row and its tag nodes, as in "json tag node of Rover" (R3-NodesLabels).
- [ ] **Concepts.** Given a word, then "Concepts" names the concepts the graph joins it to, other than the concept **word**, most specific first in B11's order: the first two, then "and {n} more" (X82), a text button that shows every name in the cell and then reads "Show less" (X70). Each name stands as plain text. A word that only the concept **word** reaches reads "word". A node that is not a word has an empty cell (settled at planning, Q3).
- [ ] **Designed states.** Given each part this story adds, while the Explorer reads, when the read fails, and with nothing to show, then it shows its designed state (B34), in Light and in Dark. The first read shows "Reading the nodes of this graph…" (X85) over skeleton rows. A failed first read shows the failure panel "The Explorer could not read the nodes of this graph." (X43) with "Try again" (X33), which repeats it. A graph with no node shows "No nodes yet." and "The nodes of this graph will show here. You add nodes on the Dashboard, outside the Explorer, or an agent adds them." (L17), with no total line. Until they arrive, each label button's count holds a still skeleton bar, and a count the Explorer could not read is absent. A table that already shows rows keeps them while it reads another page, a sort, a filter or a label: its total line reads "Reading rows {a} to {b}…" (X77), and "Previous" and "Next" do not respond. If that read fails, the rows stay under the strip "The Explorer could not read the next rows. The rows below are the last ones it read." (X35) with "Try again", which repeats that read. A filter that matches nothing reads "No node here has “{text}” in its name." (X80) with "Clear the filter", which empties the box. The filter row and the label buttons stay, and the foot is absent.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:concept-header`: concept header. The six headers by other authors with no superset read "outside every concept".
- `39998:<SBA>:superset` and `39998:<SBA>:set`: a concept reaches a node down its class thread, from its superset through its sets.
- `39998:<SBA>:class-thread`: class thread. Whether a concept reaches a node is read through it, as graph rule 8 reads it.
- `39998:<SBA>:word`: the concept **word**. A node it alone reaches is a word, and its "Concepts" cell reads "word".
- `39998:<SBA>:nostr-user`: person nodes. It has no elements (PRD §6, Person).

Tag nodes, change entries and placeholders map to no concept (PRD §6). The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3).
- "Preview" at the end of each row (X69) and the preview panel: `tapestry-explorer-finish` #1 (queue story 25).
- The pages of a tag node, a change entry, a person node and a placeholder: `tapestry-explorer-nodes` #2 (queue story 15). The page of a node outside every concept: `tapestry-explorer-nodes` #3 (queue story 16). Until each ships, its rows' names stand as plain text.
- The switch "Seen from" on the word page (queue story 9). The trail and "Copy link" (queue story 7).
- The tab "Picture" (queue story 21). The Nodes table inside a tapestry, with the column "In by" (X173) and label buttons with no count (L22): queue story 22. The graph picker and the graph in view in the address (queue story 20). Search (queue story 19).
- A sort by date, and a list of what changed lately (D24; open question 44 places it in Phase 3).
- The hints on headings (D58). A heading holds its term as plain words, then its sort button, or its term alone.
- The rest of the narrow window (B23) and the keyboard rules (B35), beyond the table scrolling sideways inside its card: `tapestry-explorer-finish` #4 (queue story 28). The page that cannot read the graph (P15): `tapestry-explorer-finish` #3 (queue story 27).
- Pages for the kinds the owner's instance does not hold, an imported reaction and the trust pipeline's score cards (open question 63).

## Open questions

**Settled at planning.** On 2026-12-11 the owner chose the Product Owner's recommendation on each:

- **The story stays whole.** It holds eight criteria, over the workflow's five. The queue approved it as one story, and its parts share one read of the graph.
- **Q1, a word's name before the word page is on staging.** It links to the word page of `tapestry-explorer-read` #5 (Loom A11.4) with no route, seen from the first concept of B11's order as that page picks it. This story merges into staging after A11.4 does. The names of nodes that are not words stand as plain text until queue stories 15 and 16.
- **Q2, the worked-out names in the sort and the filter.** They count. The nodes with no name of their own still come after every named node, and among themselves sort by worked-out name, with a change entry's time in time order. The filter box matches a worked-out name too, so "Rover" finds Rover's tag nodes.
- **Q3, the concept word in "Concepts".** Left out, unless it is the only concept, so a cell names the concepts that say something about the word. Most specific first, so the first concept named is the one the word's name opens seen from (R3-Nodes).

**The Product Owner's calls where the guides are silent.** The owner accepted each on 2026-12-11, at this story's gate:

- "Labels" leaves out TapestryNode, as R3-Nodes draws it, and shows the rest A to Z. The drawings show the labels in the order the graph stores them, which is no order a reader can follow.
- The label buttons stand in §6.1's order. Each count counts the whole graph, whatever the filter box holds, so "TapestryNode · every node · {n}" equals the {n} of X72. A button whose count is 0 cannot be pressed. Pressing TapestryNode lists every node.
- With a label pressed, the total line is the line B4 gives, then the tail of X171. With one label the tail reads " · nodes with {label}". With three or more it reads as in " · nodes with ListItem, Property or Set". The words file gives the form for two.
- A tag node, a change entry, a person node and a placeholder read their own kind whatever reaches them, since each is not a word (B20).
- A word or a node outside every concept with no name reads "no name of its own" alone, as the Concepts table reads a nameless concept, and sorts after the worked-out names.
- X43's {name} reads "the nodes of this graph", as X85's form for this table does.
- A concept named in "Concepts" stands as plain text. "and {n} more" works as it does in the concept page's tables (`tapestry-explorer-read` #3).
- The address carries the pressed labels. A label that is not one of the twelve is dropped.
- A node that a concept reaches only through the concept **word** is a word (D53 says "no concept", and **word** is a concept whose validation node is a JSON Schema). Its "Concepts" cell reads "word". Graph rule 8 reads such a node more strictly and names it a finding.

**Engineering's, decided at Architecture:**

- **Open question 1, the read.** No operation lists every node with its labels, its kind, its worked-out name and its concepts (PRD §5.6). The Architect designs one that filters, sorts and pages 29,320 nodes on the server, gives the twelve label counts, and lets "Go to page" open any page. Earlier Explorer reads were held to 2 s (ADRs `tapestry-explorer-read/0001`, 0003 and 0004). The read has to say, for each header, set or item, whether a concept reaches it, by the same answer the word page gives (`tapestry-explorer-read` #5) and graph rule 8 reads.
- **The description.** Which description a row shows, where a node has one: a concept header's as the Concepts table shows it, and a word that holds one for each concept the one of the concept its name opens seen from. A row shows no description that its node's own page would not show.
- **Cases the owner's instance does not show.** A tag node that belongs to no node, or to a node with no name. A placeholder that no concept header points at. A node of a kind the first version has no page for, such as a score card (open question 63). The Architect brings back each case the read finds, with a choice that shows no false sentence.
- **Shared code.** `tapestry-explorer-read` #5 (Loom A11.4) is being built beside this story and also touches the Explorer's routes and table parts. This story merges staging in after A11.4 lands and keeps its changes to shared files small.

## Planning evidence

No read was made at planning. No operation answers nodes by label (open question 1), and this Mac's admin key does not reach the owner's instance. Every check figure is the owner's instance's on 2026-12-08, as PRD §5.6, §6 and the queue give them:

- 29,320 nodes, each carrying TapestryNode. 19,241 tag nodes, 6,190 change entries, 855 person nodes and 3 placeholders. The other 3,031 are the parts of concepts, their elements, and the twelve nodes outside every concept: six concept headers by other authors, four supersets and two other items.
- The twelve label counts of §6.1. 19,241 and 6,190 make 25,431, as R3-NodesLabels draws it.
- Each person node holds its public key and its tapestryKey and nothing else. The three placeholders stand for other authors' concept headers.

The review confirms them on the owner's instance, read only, on the owner's yes. The figures will have moved since 2026-12-08, since the owner's graph grows. They were confirmed on 2026-12-12: see "On the owner's instance" under Evidence.

**After staging (2026-12-12).** The table went to staging in TapestryProtocol/tapestry#409, did not answer there, and came off in #411. On the owner's yes, read-only counts on both deploy targets, from Neo4j's count store, are in ADR Amendment 3's table. Staging held 3,883,481 nodes and production 4,658,015, most of them web-of-trust person nodes, score cards and sets. The owner then chose the size gate of the criterion "A graph too large to list at once" (PRD D60) over leaving the web-of-trust data out and over a stored sort key.

## Evidence

Decision 8's measure is in ADR 0001's Measured section. On a made-up graph of the owner's size every call answered within 2 s cold, the slowest in 1.55 s, and in 0.15 to 0.26 s warm.

Amendment 3's measure is in ADR 0001's "Measured again" section. On a made-up graph of staging's shape, 3,938,774 nodes, every call answered within 2 s cold. The slowest, the first page of NostrEventTag's 50,000 nodes, took 1.49 s; a read past the bound took 0.27 to 0.29 s, reading no node. Staging's own plans, read only, use the count store and a scan of the asked labels.

The browser run took place on 2026-12-11. A production build of the UI ran behind a small server that answered list-nodes, list-labels and list-concepts through the operations' own `run`, against the measure's throwaway Neo4j seeded at 29,320 nodes. So every row on screen was a real answer of the statement. The server reached no instance. The browser pane of the desktop app read it at 1440 px and 760 px, in Light and in Dark.

- `/explorer/nodes` showed the title, the tabs Concepts and Nodes (the nav "Tabs of Whole graph", Nodes current), CP2, the twelve label buttons with their counts, and "1 to 25 of 29,320". Kind and Concepts had no sort control.
- NostrEventTag and GraphChange pressed wrote both labels to the address and read "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange". A tag node read "d tag node of class thread" with X84 under it, and its Labels cell left out TapestryNode.
- The filter "rover" read X77 during the pause, then 8 rows and "8 of 29,320 nodes". Rover linked to `/explorer/node/{key}`, and the link opened the word page.
- Labels Z to A on page 600 read "14,976 to 15,000 of 29,320". The address `?page=9999` took page 1,173, "29,301 to 29,320 of 29,320". "Go to page" opened 700, ignored 2.5, and opened 1,173 with Next off.
- A change entry read "graph add-relationship · 11 Dec 2025, 01:24 UTC", and a placeholder "placeholder for concept graph".
- States:
  - A failed later read kept page 1's rows under X35, with "Try again".
  - "Try again" under a slow read showed "Reading rows 26 to 50…" over the kept rows, with Previous and Next off.
  - A failed first read showed X43 and "Try again". An empty graph showed CP2, then L17.
  - With the label counts held, each button showed a still 24 by 12 px bar and could not be pressed, while the table read. With the counts failed, a pressed label stayed usable.
- At 760 px in Dark the label buttons wrapped, and the table kept its 1,230 px and scrolled sideways inside its 710 px card. The page itself did not scroll sideways.
- The Concepts page drew the same tabs under its title, with its table and counts.

The run's notes are in the worktree's `tmp/a11-14-measure/browser/notes.md`, copied to the main checkout's `tmp/` before the worktree goes. The check figures on the owner's instance were confirmed on 2026-12-12, under Evidence.

**On staging (2026-12-12), and reverted.** The story merged into staging as `b50459559` (TapestryProtocol/tapestry#409), and the smoke test passed signed out. Signed in, the page sat on "Reading the nodes of this graph…" for over 15 seconds. Staging holds 3,883,472 TapestryNodes, 3,138,796 of them web-of-trust users: 132 times the owner's 29,320. `graph list-nodes` collects and sorts every matching node for each page. On the owner's yes it was reverted on staging (TapestryProtocol/tapestry#411), and the story is back with the Architect. The review's "After staging" entry gives the detail.

**On staging again, bounded (2026-12-12).** Amendment 3's bound merged into staging as `bc8615325` (TapestryProtocol/tapestry#413) at 14:45:32 UTC, three seconds after the safe-to-merge check answered safe on its first attempt. All seven checks had passed, and deploy run 48987284969 succeeded in 1 min 47 s.
- **Signed out, the smoke test passed.**
  - The served docs went from 265 paths to 267, gaining exactly `list-nodes` and `list-labels`.
  - The bundle changed from `index-DfaXjNLc.js` to `index-D2xuWA_q.js`, and it holds X244, X245 and X246.
  - Both reads answer 401 signed out.
- **Signed in, read only, `/explorer/nodes` showed the bounded table.**
  - The twelve buttons carry stored counts, and X246 stands under them.
  - X244 reads "This graph holds 3,883,982 nodes". Exactly TapestryNode, NostrUser and Set are disabled.
  - Pressing NostrEventTag listed "1 to 25 of 3,358 · nodes with NostrEventTag".
  - `list-labels` answered in 177 ms, the read with no labels in 138 ms, and NostrEventTag's first page in 1,467 ms. The console showed no errors.
- **Records:** the worktree's `tmp/a11-14-staging-bounded/`, copied to the main checkout's `tmp/` before the worktree goes.

The check figures on the owner's instance were read on 2026-12-12, below.

**On production (2026-12-12).** The owner approved the promotion, which `promote/a11-14-nodes-bounded-2026-12-12` pinned at staging's verified `3e2cd6ff1`. It merged into main as `a6f18ba77` (TapestryProtocol/tapestry#415) at 16:29:58 UTC.
- **Before the merge:** `stack-free` and `main-source-guard` passed, and production's safe-to-merge check answered safe on its first attempt.
- **The bundle:** the only code over main was #413's, byte for byte. Everything else was records: #414, #409 with its revert #411, and tapestry-explorer-read #5's #410 and #412.
- **The deploy:** run 48997887841 succeeded in 1 min 33 s.
- **Signed out, the smoke test passed.** The served docs went from 265 paths to 267, gaining exactly `list-nodes` and `list-labels`. The bundle changed from `index-DfaXjNLc.js` to `index-D2xuWA_q.js` and holds X244, X245 and X246. Both reads answer 401 signed out.
- **Signed in, read only, `/explorer/nodes` showed the bounded table.**
  - X244 reads "This graph holds 176,074 nodes".
  - TapestryNode, NostrUser, Set and GraphChange are disabled. GraphChange's count is 0, since production holds no change entries.
  - Pressing NostrEventTag listed "1 to 25 of 2,351", of its stored 3,105. Production has not run the tapestry-keys migration, so 754 tag nodes hold no key and the table leaves them out, as X246 says.
- **Read times.** On the container that had started three minutes before, the first reads took 2,204 ms (`list-labels`), 1,872 ms and 1,745 ms. After a reload they took 330 ms, 212 ms and 367 ms. The console showed no errors.
- **Records:** the worktree's `tmp/a11-14-production/`, copied to the main checkout's `tmp/` before the worktree goes.

**On the owner's instance (2026-12-12), read only.** On the owner's yes, the check figures were read on david.tapestry.ninja. That instance still ran the code from before #413, since brains take staging's image at their nightly roll. So a script ran this branch's `graph list-labels` and `graph list-nodes` through their own `run`, and sent every statement to the instance's public read endpoint, `POST /api/neo4j/query`. That endpoint answers plain reads with no sign-in (deploy/RUNBOOK.md), so each figure is the table's own answer on the owner's graph. Writes were refused in the script, and nothing else was contacted.

Every check figure holds, grown since 2026-12-08:

| Check figure | 2026-12-08 | 2026-12-12 |
|---|---|---|
| Rows (TapestryNodes) | 29,320 | 29,441: 19,294 tag nodes, 6,245 change entries, 855 person nodes, 3 placeholders, 3,032 words, 12 outside every concept |
| Outside every concept | 12 | 12, the same mix: six concept headers by other authors (nostr event tagging, nostr relay, nostr user tag, tag, tag pinning, tagging with specific tag), four supersets (of nostr relays, nostr user tags, tag pinnings and tags), and two of the owner's own items |
| Placeholders | 3 | 3, worked out as "placeholder for external source", "placeholder for rabbit breed" and "placeholder for source type", each another author's concept header |
| Person nodes | 855 | 855, each holding only `pubkey` and `tapestryKey` |
| NostrEventTag and GraphChange pressed | "1 to 25 of 25,431" | "1 to 25 of 25,539" |

- **The graph is not large.** 29,441 is under the bound, so `list-labels` answered `stored` false and the table lists every node, as Decision 5 reads them.
- **The paging run:** all 29,441 rows, in 118 pages of 250.
- **Times.** Measured from this Mac, each statement crossed the internet and the endpoint's own plan check, so these overstate the page's own cost:
  - the first call of `graph list-nodes`: 4,351 ms;
  - the pages: 1.6 to 2.8 s;
  - `graph list-labels`: 817 ms.

  The page's own times will show once the next nightly roll brings #413 to the instance.
- **Records:** the worktree's `tmp/a11-14-owner-check/`, copied to the main checkout's `tmp/` before the worktree goes.
  - `check.js` and `result.txt` are the paging run. Its first run read a field the answer does not carry, so `result.txt` names no placeholder.
  - `placeholders.js` and `placeholders.txt` are the one call that read the placeholders' names.

## Deviations

These are the build's own small calls. ADR 0001's Amendment 1 holds the one place where the build departs from its Decisions.

- **One word the ADR's list left out.** Decision 7 asks for the strip X35 over rows kept after a failed read, but the Implementation notes' list of words to add has no X35. `explorerWords.js` now holds it, from the design-words row, so NP18 can draw it. S7 forbids typing the string in the page.
- **The read.**
  - `wordKey` comes from one small extra statement: the header at `firmwareUuid('word')`, by placementGraph's test. With no such address it is null and the statement is skipped.
  - When `total` is 0, the label list and the page statement are skipped. The answer is `matched` 0, `offset` 0 and no rows.
  - The filter is lowercased on both sides inside the statement, rather than sent lowercased as `$text`. The rows that match are the same.
  - When a node holds several description tags with text, the first by code point wins. `headersByKey` runs only for a header row that still has no description.
  - A change entry whose `at` has a month outside 01 to 12 gets no date, so its worked-out name is null.
  - Each slot of a W7 form is filled once, so a stored value holding a slot's name stays as written. A W7 form with a slot the read cannot fill throws when the read builds its page statement, so the read fails rather than answer wrong names, and LN5 fails on such a change to the words file.
  - list-labels repeats list-nodes' rows test in its own statement, because a declaration file exports one declaration.
  - If two NostrUser nodes share a public key, `R.trust` counts a row twice. Other reads share this.
  - A placeholder's worked-out name takes the name of any node that points at it through `REFERENCES`, the first by code point (ADR Decision 3), not only this instance's concept header, as criterion 4 words it. On the owner's instance only concept headers point at placeholders, so the names are the same there. The owner kept the ADR's rule at the review gate on 2026-12-12.
- **`clients/cli/skill/SKILL.md`** names both reads in the Find job's row and section, as help-matches-answers' HM23 requires of every catalog operation.
- **The page.**
  - The 300 ms filter pause counts as reading: X77 shows and Prev and Next are off. Any other change in that window goes with the filter's read. Over an answer that matched nothing, the foot with X77 stands in X80's place while a read waits, unless the filter is again the one that matched nothing (ADR Amendment 2, from review rounds 1 and 2).
  - The label buttons and the filter box appear once the first page is in. During the first read the card shows CP2 and the skeleton, as the Concepts table hides its choices.
  - L17 keeps CP2 above it, as the Concepts table keeps CP1 over L16.
  - A word with no name of its own still links, with X84 as its caption, as the Elements table does.
  - An answer for a page past the end is filed under the page it holds, so the address takes that page without a second read.
  - The total line, its label tail and X80 name the filter and the labels of the answer on screen, so after a failed read they still describe the rows under the strip (ADR Amendment 2, from review round 1).
  - A label press carries the address's filter, not unsent text in the box. Typing writes the address at once, so the two differ only while the router catches up.
  - An answer with no `nodes` list or no numeric `offset` counts as a failed read.
  - The label buttons sit in their own row above the table's filter row, as the Relationships table's type buttons do.
  - Column shares: Name 34%, Kind 16%, Labels 26%, Concepts 24%. The ADR names none.
  - The page reuses the existing square tag, caption, choice button and bar classes, and adds one rule, `.explorer-worked-name`.

## Linked artifacts

- ADR: [tapestry-explorer-nodes/0001, the Nodes table: a paged read of every node](../../decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md), with Amendment 7 to [graph-operations-first-slice/0011](../../decisions/graph-operations-first-slice/0011-list-elements-and-the-read-conventions.md) Its Amendment 3 (2026-12-12, after staging) bounds each read at 50,000 nodes (PRD D60).
- Test plan: [1-the-nodes-table.test-plan.md](1-the-nodes-table.test-plan.md) (its "Amendment 3" section covers the 50,000-node bound)
- Review: [tapestry-explorer-nodes/1, rounds 1 to 3](../../reviews/tapestry-explorer-nodes/1-the-nodes-table.md) (round 3 reviews Amendment 3)
