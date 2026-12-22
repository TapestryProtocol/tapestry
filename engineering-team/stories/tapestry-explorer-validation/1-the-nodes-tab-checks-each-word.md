# Story 1: The Nodes tab checks each word against its validation nodes

**Status:** Done
**Created:** 2026-12-19
**Type:** Feature

**Epic:** `tapestry-explorer-validation` (#1), `engineering-team/epics/tapestry-explorer-validation.md`
**Book:** `engineering-team/audits/tapestry-explorer-nodes-validation/book.md` (acceptance frame)
**Loom:** none yet. Branch `feat/explorer-nodes-validation`.
**Source:** the owner's ask in conversation, 2026-12-19, with the shape chosen after a feasibility discussion: the marks of the page in view on every visit, plus a button that checks every word.
**Depends on:** `tapestry-explorer-nodes` #1 (the Nodes table, ADR tapestry-explorer-nodes/0001), `tapestry-explorer-read` #5 (the word page, its card "Validation nodes", its marks and reasons, ADR tapestry-explorer-read/0005) and `tapestry-explorer-read` #7 (the marks of a concept's Elements table, ADR tapestry-explorer-read/0007). Each is Done, on staging and on production.
**PRD (rules that bind, not scope):** `product-team/prd/tapestry-explorer.md` §5.9 (marks in a table), §5.19 (loading, failure and nothing to show) and §6 (Validation result), with D3, D26, D56, D57 and D59.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B27 (the Nodes table), B4 and the Table card (every table's rules), B7 (the Elements table's marks column, choices and sort, which this column follows), B24 (the choice and the sort in the address) and B34 (every part's three states), with the pieces The three marks, Choice button, Table card and Failure panel in its strip form. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string it already holds, verbatim and by id. `product-team/guides/tapestry-explorer-style-guide.md` on voice. A string marked *(new words)* is not in the words file; it binds as written here once the owner approves this story.

## Background

The Nodes tab lists every node the graph holds: 29,708 on the owner's instance on 2026-12-19. The Explorer already checks a word against its validation nodes in two places. A word's own page shows each check in its card "Validation nodes", one row for each JSON Schema node of each concept that reaches the word. A concept's Elements table shows each element's mark against that one concept's JSON Schema. To learn which words fail anywhere in the graph, an owner must still open every concept, or every word.

The owner asked for a column on the Nodes tab that says whether each node validates against its validation nodes. Today a node's validation nodes are the JSON Schema nodes of the concepts whose class thread reaches it, so only words have any; tag nodes, change entries, person nodes, placeholders and nodes outside every concept have nothing to check yet.

The Nodes tab reads its rows a page at a time, 25 to a page. So the column works in two steps. The words of the page in view are checked whenever the page shows, with nothing to press. A button, "Check every word", checks every word in the graph; only then can the reader count the marks, list only the words that fail, or sort by mark, since those need every word's mark. Each mark is worked out on the visit and kept nowhere (D57), from the Tapestry JSON the Tapestry LMDB holds for the word (D59). The Explorer still only reads (D3).

The path it serves (PRD §4): The Builder Checking the Graph, step 3 (Tracking down what is broken), across the whole graph instead of one concept at a time.

## User-facing description

As an instance's owner or one of its admins, I want the Nodes tab to show whether each word passes its validation nodes, and on request to count, list and sort every word of the graph by that result, so that I can find what is broken anywhere in the graph without opening each concept or each word.

## Acceptance criteria

Strings are verbatim from the words file, with their ids, unless marked *(new words)*. Bold in a string is bold on the page. "The owner's instance" is david.tapestry.ninja. A check figure comes from that instance, read on 2026-12-19 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **The column and a word's mark.** Given the Nodes tab, then its headings read "Name", "Kind", "Labels" and "Concepts" (X168), then a fifth, "Checked against its validation nodes" *(new words)*. A word's cell holds one mark, as a pill with its word and its own shape (The three marks, W3), taken over every check its word page's card "Validation nodes" shows: "Fails" when any check fails; else "Could not be checked" when any check could not be checked; else "Passes". A "Fails" cell shows the first reason of the first failing check, in the card's order, built by story 5's rules so that it reads word for word as on the word page, then "and 1 more reason" or "and {n} more reasons" (X106) when the failing checks give more. That is a text button: pressed, the cell shows every reason of every failing check, each with its line as the word page shows them, and the button reads "Show less" (X70). A "Could not be checked" cell shows its reason and its line. A "Passes" cell shows the mark alone. A node that is not a word has an empty cell, as its "Concepts" cell is (settled at planning, Q2). Check figures: The tab opens on a first page of 25 words, by name: 24 read "Passes", and "Stop asking me how to do it. You figure it out." reads "Fails" with "The Tapestry LMDB holds no Tapestry JSON for this word. Building a word writes its Tapestry JSON, and no build has run on this word." (RS4) and nothing more. Rover reads "Passes": both its checks, against dog and against word, pass. core nodes graph for the concept of class threads fails two of its three checks and reads "The field coreNodesGraph.slug is missing.", then "and 1 more reason"; pressed, its cell adds "The field graph.graphType is missing." Every tag node, change entry and person node has an empty cell.
- [ ] **The page in view.** Given any page of the Nodes tab, when it shows, then the marks of its words are worked out on that visit, with nothing to press, and the rows do not wait for them. Until a word's mark arrives, its cell reads "Checking…" (X104), as plain text and no pill, and never "Could not be checked". Going to another page, pressing a label, typing in the filter box or sorting works out the marks of the rows then shown. A word changed since an earlier visit shows its mark as it stands now. When the marks of a page cannot be worked out, the rows stay, each cell whose mark did not arrive reads "No mark" (X39), as plain text and no pill, and a strip over the table reads "The Explorer could not work out the marks." (X36), then "The rows are complete. Only the marks are missing." (X37), and "Try again" (X33), which works them out again while the rows stay.
- [ ] **"Check every word".** Given the Nodes tab, then the table card's head holds a button, "Check every word" *(new words)*. Pressed, it works out the mark of every word in the graph, whatever labels, filter, sort or page the table shows. While it runs, the button cannot be pressed again, and "Checked {m} of {n}" (X104) stands beside it, {n} every word in the graph and {m} those whose mark has arrived. The table stays usable meanwhile, and the page in view keeps getting its own marks first. Once every word is checked, four choices stand in the table card's head: "All {n}", "Passes {n}", "Fails {n}" and "Could not be checked {n}" (X103), each a Choice button, counts written with a comma past a thousand. "All {n}" counts every node the table holds, and each mark's count covers every word of the graph with that mark, so the three mark counts add up to the number of words. Pressing "Check every word" again works every mark out again. Leaving the Nodes tab drops every mark, and coming back shows the button with no choices. Check figures: the table holds 29,708 nodes, 3,036 of them words. Once every word is checked, the choices read "All 29,708", "Passes 2,426", "Fails 610" and "Could not be checked 0".
- [ ] **The filter by mark and the sort.** Given every word checked, when the reader picks a mark choice, then the table lists only the words with that mark, across every page, and returns to its first page (B4). The label buttons and the filter box work within the choice, and the total reads as B4 gives it (X73, X74). A node that is not a word shows only under "All". The marks column then carries a sort button like every other column, reading "Sort" (X78) until pressed. Its first press orders the rows Fails, then Could not be checked, then Passes, and the button reads "Fails first"; the next press reverses the order, and the button reads "Passes first" (X243). Within each mark the rows keep the table's name order, and a node with no mark comes last either way (D56). The button's accessible name follows AN3, as in "Sort by Checked against its validation nodes, Fails first". Before every word is checked, the marks column has no sort button and no mark choices show. The address carries the choice and the sort (B24). Opening an address that carries either starts checking every word as if "Check every word" were pressed; the table keeps its rows in name order under "Reading rows {a} to {b}…" (X77) until every word is checked, then shows the rows that choice and sort give. Check figures: "Fails 610" lists 610 rows over 25 pages. 103 of them are the elements of ruling, which have no Tapestry JSON (Planning evidence). Pressed once, the marks sort opens on "Stop asking me how to do it. You figure it out.", then "Adopt CTCs", and ends on the 26,672 nodes that are not words. Pressed again, it opens on the first word that passes by name, "Relative Histories" Formulation of Quantum Mechanics I: Introduction.
- [ ] **When "Check every word" fails.** Given a check of every word that cannot finish, then the rows stay, the marks of the page in view stay, and no mark choices show. A strip over the table reads "The Explorer could not work out the marks." (X36), then "The checks did not finish. {m} of {n} words have no mark." *(new words; X38 says "elements", and these are words)*, and "Try again" (X33), which checks again the words with no mark. The sort on the marks column does not appear. An address that carried a mark choice or the marks sort settles to "All", and the address follows. Each part this story adds shows its designed state in Light and in Dark (B34).

## Concepts touched

The Explorer reads these firmware concepts and writes none of them. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. A word's validation nodes today are the JSON Schema nodes of its concepts, each joined to its concept's header by `IS_THE_JSON_SCHEMA_FOR`.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`: the class thread through which a concept reaches a word, as the Nodes table's "Kind" and "Concepts" read it.
- `39998:<SBA>:word`: the concept **word**, one of every word's concepts, whose JSON Schema checks each word.
- `39998:<SBA>:relationship-type`: the validation edge and the class thread's types, which firmware names.

The Tapestry JSON is no concept. It sits in the Tapestry LMDB under the word's tapestryKey, and only the build writes it (D59). The owner's own validation vocabulary on his instance (the concept *validation method* and the relationship types for JPG and PNG validation nodes) has no edge yet, so no word has a validation node other than a JSON Schema. The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Fixing a failing word, or building its Tapestry JSON.
- Keeping a mark between visits, or storing any verdict, in Neo4j, in the Tapestry LMDB or in the browser (D57; CLAUDE.md, principle 3). Reading the verdicts the derive step caches inside a word's Tapestry JSON as a source of the mark (D59: the mark checks the Tapestry JSON itself).
- Validation nodes other than JSON Schemas, such as JPG or PNG ones, and nodes that are not words. They have nothing to check yet; the column shows them when they do.
- Changes to the word page or to a concept's Elements table. A count of failing words on the Dashboard, the Concepts table or anywhere outside the Nodes tab. A mark per concept in the Nodes tab's cell.
- Diagnosing why words fail (Loom P-157, P-158).
- Filing a Loom task or proposal for this work; offered to the owner separately.

## Open questions

**Settled at planning (2026-12-19).** The owner's answers:

- **Q1, a word's cell.** The owner chose "Mark and first reason (Recommended)" over "Mark only": the cell reads as an Elements table cell does, with X106 as a text button.
- **Q2, a node that is not a word.** The owner chose "Empty cell (Recommended)" over "Nothing to check": the cell is empty, as that row's "Concepts" cell is.
- **Q3, the check figures.** The owner chose "Yes, your instance (Recommended)" over "No reads now". The Product Owner read the owner's instance read-only as Zeus (Planning evidence). The answer gives no yes for reads on staging: the Architect asks again before any.

**The Product Owner's calls where the guides are silent.** The owner accepts or changes each at this gate:

- **One mark over every check.** A word's checks can span several concepts (word, and each concept more specific than it). The cell takes the worst, Fails before Could not be checked before Passes, as the Elements table does for a concept with two JSON Schema nodes (ADR tapestry-explorer-read/0007 Decision 6), so a word that fails anywhere never shows as passing.
- **The new words.** The column heading "Checked against its validation nodes", parallel to X102's "Checked against the JSON Schema of **{concept}**". The button "Check every word". The strip line "The checks did not finish. {m} of {n} words have no mark.", X38 with "words" for "elements". The book's close sends all three back to the product team for the words file.
- **The counts.** Each mark's count covers every word of the graph, whatever labels or filter the table shows, as an Elements table's counts cover every element whatever its filter box holds. "All {n}" counts every node, since nodes that are not words show only under "All".
- **An address that carries a mark choice or the marks sort** starts the check of every word by itself, so a copied link opens on what it names.
- **Leaving the tab drops every mark** (D57). Within one visit, a page shown again may show the marks already worked out on that visit.

**Engineering's, decided at Architecture:**

- **The cost.** The marks of a page in view take one check of at most 25 words; every word of the owner's instance is about 3,000 checks. ADR tapestry-explorer-read/0007 measured 100 words of the concept word at 49–65 ms a request, and every mark of word's 2,929 elements within 1.8 s on a first visit, but against one concept's JSON Schema. Here each word is checked against every concept that reaches it. The Architect gives a timing check before Review, on the owner's size and on a larger graph, and says how the button behaves on staging (about 3.9 million nodes). If it cannot meet the Explorer's bounds, Architecture brings that back to the owner with the choices.
- **Listing by mark when the server pages the table.** The Nodes table filters, sorts and pages on the server (ADR tapestry-explorer-nodes/0001), but the marks are worked out from the Tapestry LMDB and kept nowhere. How the table lists only the words of one mark, or sorts by mark, across every page is the Architect's.
- **One rule for every place a mark shows.** The cell's mark and reasons come from story 5's rules, so the Nodes tab, the word page and the Elements table cannot differ.

**The owner's, standing as drawn until answered.**

- **Open question 6, point of view.** Every list reads from everyone's point of view (D57). Criteria: all of them.

## Planning evidence

On 2026-12-19 the Product Owner read the owner's instance with read-only calls as Zeus, an admin there, on the owner's yes (Q3): `graph list-nodes`, every page of 200, then `graph check-node` for each of its 3,036 words, two at a time, then `graph list-validation-nodes` for three words to put their reasons in the card's order. Every call was a GET with `pov=everyone`, and nothing was written. A planning script took each word's worst mark over its checks and built the reasons with this branch's own marks module, as the word page builds them. The records are in `tmp/explorer-nodes-validation/planning-reads/`, copied to the main checkout's `tmp/` before the worktree goes.

- **Sizes.** 29,708 nodes: 19,315 tag nodes, 6,487 change entries, 3,036 words, 855 person nodes, 12 outside every concept and 3 placeholders. So 26,672 rows have nothing to check.
- **Where the words sit.** Of the table's 1,189 pages of 25 by name, 122 hold a word. The first page holds 25. Most pages hold only tag nodes and change entries.
- **Checks per word.** 103 words have one check, 2,200 have two, 722 have three and 11 have four. Most words are checked against the concept word's JSON Schema and their own concept's, so a mark over every check differs from any one concept's mark.
- **Marks.** 2,426 words pass every check, 610 fail at least one, and none could not be checked.
- **Failing checks by concept.** graph 279 (story 7 found 279 too), ruling 103, word 93, core nodes graph 92, validation tool 67, harness file 23, relationship 22, property 11, property tree graph 5, graph type 4, and eight concepts with one or two each.
- **Causes.** 271 checks miss the section graph, 104 find no Tapestry JSON, 92 miss coreNodesGraph, 92 miss graphContext, 75 find the wrong word types, and the rest are other missing fields. The 104 with no Tapestry JSON are ruling's 103 elements and one other word. The derive pass of 2026-12-12 left ruling out on purpose, as the owner's protected list, and the concept word's class thread does not reach ruling, so each of its elements has the one check.
- **A rough timing, not the page's.** `check-node` answered in 43 ms at the median, 96 ms at the 90th percentile and 222 ms at the most, one word a call, from this Mac across the network. The Architect measures the page's own reads.

## Linked artifacts

- ADR: [0001-marks-on-the-nodes-tab.md](../../decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md)
- Test plan: [1-the-nodes-tab-checks-each-word.test-plan.md](1-the-nodes-tab-checks-each-word.test-plan.md)
- Review: [1-the-nodes-tab-checks-each-word.md](../../reviews/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md)

## Deviations

Logged at Implementation (2026-12-20), one line each: what was done and why.

- **The choices stand in the card's head beside "Check every word"**, drawn with `ExplorerTable.jsx`'s now-exported `ChoiceButton`, not through ExplorerTable's choice row: on a large graph they must show over X244, where no ExplorerTable renders.
- **`ChoiceButton` gains an opt-in `pressable` flag** so "All" with no count (a large graph) can still be pressed; otherwise a reader on Fails could not return to All. Tables that don't set it are unchanged.
- **"All" with labels pressed counts list-nodes' total for those labels**, the same `all` that `markPage` takes (Amendment 1, point 6), since the one list-nodes read allowed under a mark choice carries the view's labels. *Reversed at review round 1 (non-blocking 1): "All" counts every node, from a count read with no labels (Decision 4), and the total line still counts within the labels.*
- **After a failed full check the marks sort settles to name, A to Z**, as the address leaves `sort=marks` (story criterion 5).
- **A stitched page shows only once the tail answer matches the asked offset and limit both**, not the offset alone (Amendment 1, point 3 checks the offset), so page 1's one-row answer never fills page 122 for a moment.
- **A word's cell with no entry reads "No mark" once the page request or the full check has failed**, else "Checking…" (story criteria 2 and 5). *Reversed at review round 1 (non-blocking 4): a cell reads "No mark" only when its own word's last request failed; while a request for it is on its way or waiting, it reads "Checking…".*
- **`ROW`, `REF` and `KINDS` moved into `_nodeRows.js`** with the other shared pieces, because `check-nodes` declares the same row schema as `list-nodes` (Decision 5).
- **`wordRows(facts, reached, placed, described, pov)` takes the descriptions already read**, not `read`: `check-nodes` reads description tags in its first statement and header descriptions in its third, because `placementGraph` is two statements and the six-statement bound (CN8) leaves no room for more.
- **`check-nodes` passes `check-node`'s `noDocument`** (from a json-tag EXISTS column in its first statement), so its checks equal `check-node`'s for relationship records too.
- **`list-nodes` adds the word filter only when `words=false`**, with no `$words` parameter, so its statements with `words` true or absent stay byte-identical to before.
- **The class-thread pattern is written once, down from the headers** (`_nodeRows.js`'s `threadDown()`): `list-words` matches on it and `list-nodes` uses it inside an EXISTS. Decision 3 sketched it upward; the nodes it reaches are the same.
- **At review round 1's fixes (2026-12-20):** "Check every word" carries `aria-disabled` while a check runs (non-blocking 5), so it no longer dims: the design-system Button dims only when `disabled` is set. ChangeFailure's "Try again" behaves the same way. X104's progress beside it says a check is running.
- **At review round 1's fixes:** a word with no check gets its empty cell in `NodesTable.jsx`'s marks cell (non-blocking 3, Decision 6), so `nodeCell` and the Elements table's cells stay as they are.
- **At review round 1's fixes:** a failed count read's X35 strip also shows on a large graph, where X244 or X245 stands in the table's place, so its "Try again" stays reachable there (non-blocking 7).
- **At review round 2's fixes (2026-12-20):** X35 stays the words of a failed count read, though its sentence "The rows below are the last ones it read" doesn't fit over X244 or X245, where no rows stand (R2-N3). The words file has no string for this case. The owner kept X35 for now; the wording goes to the product team at the book's close, with the three VN strings.

## Evidence

**On staging (2026-12-20, UTC).** On the owner's yes, the story merged into staging at 20:57:18 UTC as `57dbb69c2` (TapestryProtocol/tapestry#527), together with the book's close.
- **Before the merge:** CI passed on the PR's head: the six `stack-free-part` jobs and `stack-free`. Staging's safe-to-merge check answered safe on its first attempt, at 20:57:16.
- **The deploy:** run 50678960570 succeeded in 1 minute 54 seconds.
- **The smoke test passed:**
  - Staging was stable after three polls, and Neo4j answered after three more.
  - Every page and public API answered 200, apart from `get-user-data`'s expected 504. Search found hits.
  - Staging serves `index-N9E_wbGC.js`, which replaced `index-BaARPOtT.js` and holds VN1, VN2 and VN3.
  - The served API docs added exactly `list-words` and `check-nodes`, and both answer "Sign in as the owner or an admin" when signed out.
- **In a Chrome session signed in on staging:**
  - On the whole graph (3,894,589 nodes), "Check every word" stands beside X244.
  - With ConceptHeader pressed, the column shows "Passes" and "Fails", with "The section graphType is missing." under a fail.
  - The concept word's Elements table still reads "All 521", "Passes 520", "Fails 1".
- **"Check every word" timed** (ADR Decision 8), on the owner's yes, with no label pressed, on 537 words:
  - Every mark arrived in 1.36 s on the first press and 0.71 s on a warm second press. Both gave "All" (no count: the graph is too large to count), "Passes 344", "Fails 193", "Could not be checked 0".
  - On the first press, the first three 100-key `check-nodes` requests took 570–718 ms, against the 500 ms bound. They ran three at once and were the first such requests since the deploy. Every later one took 225–301 ms.
  - The first `list-words` page took 343 ms, the first call since the deploy, which Amendment 2 records but doesn't bound. Every later page took 67–208 ms.
  - Pressing "Fails 193" listed the failing words with no label pressed: "1 to 25 of 193 that match, of 537".
- **Light and Dark by eye**, on the owner's yes. The slow and failing states were made in the one tab, by holding or failing its own requests; every request was a read. All of these read clearly in both appearances:
  - checking ("Checked 300 of 537", with the button at full colour);
  - done;
  - the column's pills and reasons;
  - every check failing (X36 with X37, "Try again", "No mark");
  - failing partway (X36 with VN3, "319 of 537 words have no mark");
  - "Try again" recovering;
  - the Explorer's 760 px minimum width, where the button and its four choices hold one row.
- **One defect seen, from before this story:** a pressed choice's loading bar can't be seen. The pressed fill and `.explorer-bar` share `--surface-muted`, since tapestry-explorer-read #2. This story's "All" reuses that choice. The fix is tapestry-explorer-read story 10, on its own branch.

**On production (2026-12-20, UTC).** The owner approved the promotion, and the story reached main through TapestryProtocol/tapestry#530. That PR's branch, `promote/explorer-nodes-validation-2026-12-20`, was pinned at `57dbb69c2`.
- **The bundle:** it carried what sat under that commit: #519, #520, #521, #522, #523, #525 and #526.
- **The merge:** CI passed on that head (the six `stack-free-part` jobs, `stack-free`, `main-source-guard`). The owner merged by hand at 22:19:45 as `09f6751e8`, so no safe-to-merge check ran. Production's hourly search-index refresh had finished at 22:06:17, so the deploy cut nothing off.
- **The deploy:** run 50687726674 succeeded, 22:19:48 to 22:22:00.
- **The smoke test passed:**
  - Production was stable after three polls, and Neo4j answered after three more.
  - The same pages and public APIs answered 200, `/explorer/nodes` among them. `get-user-data` gave the expected 504 in 15.9 s, and search found hits.
  - Production serves `index-N9E_wbGC.js`, the bundle staging was checked on.
  - The served API docs list `list-words`, `check-nodes`, `list-nodes` and `remove-from-concept`. The two new reads refuse signed-out requests.
- **In a Chrome session signed in on production**, which reads as the owner's or an admin's:
  - On the ConceptHeader page of the 4,669,104-node graph, the column marked all 25 rows, 19 passing and 6 failing, with no console errors.
  - The concept word's Elements table reads "All 495", "Passes 494", "Fails 1".
  - "Check every word" was not pressed on production.

**On the owner's instance, david.tapestry.ninja (2026-12-22, 02:27 to 02:30 UTC).** On the owner's yes, in a Chrome session signed in there, after its nightly roll had brought this code. Every request was a read.
- **The figures match, given one change to the graph:**

  | | 2026-12-19 | 2026-12-22 |
  |---|---|---|
  | All | 29,708 | 29,737 |
  | Words | 3,036 | 3,040 |
  | Passes | 2,426 | 2,429 |
  | Fails | 610, over 25 pages | 611, over 25 pages |
  | Could not be checked | 0 | 0 |
  | The first page | 24 passes, one fail | 24 passes, one fail |

- **The change:** a set, "relationship types for reduction", and its three elements, added at 01:24 UTC that day. Those 4 words, their 4 change entries and their 21 tag nodes are the 29 extra nodes. The three elements pass. The set fails because the Tapestry LMDB holds no Tapestry JSON for it.
- **An address with `choice=fails&page=25`** started the check itself and opened rows 601 to 611, with "Next" off.
- **"Check every word" timed** (ADR Decision 8), on 3,040 words. It missed the 4 s bound:
  - Every mark arrived in 9.5 s on the first press and 9.1 s on the second. Before Review, the local measure took 2.5 s (ADR Amendment 2).
  - The 32 `check-nodes` requests took a median of 822 ms and then 833 ms, against 500 ms. The 16 `list-words` pages took a median of 506 ms and then 462 ms, against 300 ms.
  - Sent again one at a time, five of six `check-nodes` requests took 323–472 ms and one took 766 ms, and four `list-words` pages took 129–169 ms.
  - OPEN.md row `2026-12-22-check-every-word-slow-owner-instance` carries it.

The records are in the main checkout's `tmp/explorer-nodes-validation/`.
