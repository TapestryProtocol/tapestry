# Story 7: The failing words of a concept

**Status:** Done
**Created:** 2026-12-12
**Type:** Feature

**Epic:** `tapestry-explorer-read` (#7), `engineering-team/epics/tapestry-explorer-read.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Loom:** A11.6 (https://loom.brainstorm.world/t/A11.6). Branch `A11.6-failing-words-of-a-concept`.
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 1, queue story 6, "The failing words of a concept", as PRD D59 changed it ("Changed by PRD D59"): each mark reads the word's Tapestry JSON in the Tapestry LMDB alone.
**Depends on:** `tapestry-explorer-read` #3 (the concept page and its Elements table) and #5 (the word page, its marks and its reasons, ADR 0005), each Done and on staging and production. Loom A11.32 settled the sort's order and words (PRD D56). `tapestry-explorer-read` #6 (queue story 5, Loom A11.5) is being built beside this story. Neither waits on the other.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.9 (the marks in the Elements table), §5.19 (loading, failure and nothing to show), §6 (Validation result) and §7.3, with D26, D53, D54, D56, D57, D58 and D59
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: B7 (the Elements table with its caption, its marks column, its mark filter and its sort), B4 and the Table card (every table, the sort button X78 and X243), B24 (the choice and the sort in the address), B33 (a concept with no JSON Schema) and B34 (every part's three states), with the pieces The three marks, Choice button, Table card, Skeleton with its caption and Failure panel in its strip form. Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id, with §4.2 as D59 changed it. `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57). Screens R3-DogElements, R3-CustomNipElements, R3-GraphElementsFailing, R3-ElementsChecking, R3-FailurePart, R3-DarkFailurePart and R3-States. Those screens also draw parts that later stories add or that D58 moved to a later phase: the trail, "Copy link", "Preview", the list panel and the hints. R3-GraphElementsFailing draws a word types reason in its words before D59's planning of story 5, and the words file binds.

## Background

Story 3 gave each concept an Elements table: every word that belongs to the concept, with the sets each sits in directly. Story 5 gave each word a page of its own, where each JSON Schema the word is expected to validate against carries a mark, "Passes", "Fails" or "Could not be checked", with every reason in plain words.

A reader who wants to know which words of a concept fail must still open each word in turn. D26 asked for the answer without that: a reader sees which words of a concept fail that concept's JSON Schema without opening each one. The design draws it as a third column of marks in the Elements table, with a filter by mark and a sort on the marks column (B7), which the owner confirmed on 2026-12-11 (D57). The sort puts Fails first on its first press (D56).

Each mark in the table is the mark that the word's own page gives for this concept, by story 5's rules as D59 set them: the Explorer judges the Tapestry JSON that the Tapestry LMDB holds under the word's tapestryKey, whole and strictly, with nothing set aside, against this concept's JSON Schema. A word with no Tapestry JSON fails, with the reason that no build has written one. The Explorer works the marks out when the reader opens the table and keeps none (D57). The Explorer still only reads (D3).

This story ends Block 1. After it, engineering can demo journey 5 of the design guide, "What is broken": open the Explorer, open a concept, see which of its words fail, and open one to read each mark with its reason.

The paths it serves (PRD §4): The Builder Checking the Graph, steps 2 (Checking what they just built) and 3 (Tracking down what is broken).

## User-facing description

As an instance's owner or one of its admins, I want a concept's Elements table to show each word's mark against the concept's JSON Schema, with its first reason, and to filter and sort the words by mark, so that I can see which words of a concept fail, and why, without opening each one.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. "The owner's instance" is the PRD's term for the owner's own instance, david.tapestry.ninja. A check figure comes from that instance, read on 2026-12-12 with read-only calls (Planning evidence). No test pins a figure from a live graph, and the review confirms them there again.

- [ ] **The caption and the marks column.** Given a concept's "Elements" tab whose concept has a JSON Schema, then the table card's caption reads "The words that belong to the concept **{concept}**, each with the result of its check." (CP3), and the table has a third column, "Checked against the JSON Schema of **{concept}**" (X102), after "Name" and "Directly in these sets". Each cell holds the mark that this concept's JSON Schema gives the word, as a pill with its word and its own shape (The three marks), and it is the mark the word's own page gives for this concept (D26, B7). Check figures: dog's one row, Rover, reads "Passes". All eleven rows of custom nip read "Passes". Of the 284 rows of graph, 5 read "Passes" and 279 read "Fails".
- [ ] **A cell's reasons.** Given a row of the Elements table, then a "Fails" cell shows its first reason under the mark, then "and 1 more reason" or "and {n} more reasons" (X106) when the check has more, and no line. "and {n} more reasons" is a text button: pressing it shows every reason in the cell, each with its line as the word page shows them (a line that serves several reasons shows once, under the last of them), and the button then reads "Show less" (X70). A "Could not be checked" cell shows its reason and its line. A "Passes" cell shows the mark alone, and RS1 stays on the word page (settled at planning, Q1). Each reason is built by story 5's rules, so the first reason in a cell is the first reason of the matching row on the word page, word for word. Check figures: in the table of graph, 271 "Fails" cells read "The field graph.graphType is missing." and nothing more, property tree graph for the concept of written content among them. property tree graph for the concept of deployments reads "Its word types do not say it is a concept graph.", then "and 4 more reasons". Pressed, its cell reads that reason, then "Its word types do not say it is a core nodes graph.", "Its word types do not say it is a property tree graph.", "Its word types do not say it is a tapestry." and "The section graph is missing.", with "The Explorer only reads. It changes no word." (RL6) once, under the last. tapestry protocol, test ontology and validation each pass the JSON Schema of the concept **tapestry**, so each reads RS7's second form: "The JSON Schema of the concept **graph** asks for “tapestry” among this word's word types. They hold “word”." bot team, firmware, infinite harness, installed firmware and physics read "Passes" alone.
- [ ] **Journey 5: the same mark from both sides.** Given the Concepts table, when the reader presses the name "graph", then the tab "Elements", then the choice "Fails", then the table lists only the words that fail the JSON Schema of the concept **graph**. When the reader opens one of them, then its word page opens seen from graph, and the row of "Validation nodes" that carries "seen from here" (X131) holds the same mark and the same first reason as the table's row (D26, B7). Check figure: "Fails 279" lists 279 rows over 12 pages. tapestry protocol, opened from there, reads "Fails" with "The JSON Schema of the concept **graph** asks for “tapestry” among this word's word types. They hold “word”." in the table and on its row of "Validation nodes" that carries "seen from here", and the same mark and reason stand under its title (B10).
- [ ] **The filter by mark and the sort.** Given a concept's Elements table once every element is checked, then the filter choices read "All {n}", "Passes {n}", "Fails {n}" and "Could not be checked {n}" (X103), with thousands written with a comma, and each count covers every element of the concept, every page included. "All {n}" equals the table's total. Choosing one lists only its rows and returns the table to its first page (B4), and the box "Filter these elements by name" (X79) works within the choice. The address carries the choice, and opening it again shows the same rows (B24). The marks column carries a sort button like every other column, reading "Sort" (X78) until pressed. Its first press orders the rows Fails, then Could not be checked, then Passes, and the button reads "Fails first". The next press reverses the order, and the button reads "Passes first" (X243). Within each mark the rows keep name order, A to Z, and a row with no mark comes last either way (D56). The button's accessible name follows AN3, as in "Sort by Checked against the JSON Schema of graph, Fails first". The address carries the sort. Check figures: dog reads "All 1", "Passes 1", "Fails 0" and "Could not be checked 0". custom nip reads "All 11", "Passes 11", "Fails 0" and "Could not be checked 0". physics glossary entry reads "All 55", "Passes 55", "Fails 0" and "Could not be checked 0". graph reads "All 284", "Passes 5", "Fails 279" and "Could not be checked 0". Pressed once, its marks sort opens on concept graph for the concept of class threads, the first fail by name, and ends on bot team, firmware, infinite harness, installed firmware and physics. Pressed again, it opens on those five, then concept graph for the concept of class threads.
- [ ] **While the marks arrive.** Given a concept's Elements table whose marks are still being worked out, then each cell with no mark yet reads "Checking…" (X104), as plain text and no pill, and never "Could not be checked". The caption over the table reads "Checking {n} words…" (X111), and the filter reads "All {n}" and "Checked {m} of {n}" (X104), {m} the elements whose mark has arrived. The three mark choices and the sort on the marks column show no count and cannot be used yet. Each carries "You can use this when the Explorer has checked every element." (X105) as its accessible description, and nothing more shows on screen (settled at planning, Q2). The other columns sort, filter and page as before. An address that already carries a mark choice or the marks sort shows it, and the table keeps the rows in name order under "Reading rows {a} to {b}…" (X77) until every element is checked, then shows the rows that choice and sort give (B34).
- [ ] **When the marks fail, and a concept with no JSON Schema.** Given a concept's Elements table whose marks could not be worked out, then the rows stay, and each cell whose mark did not arrive reads "No mark" (X39), as plain text and no pill. A strip over the table reads "The Explorer could not work out the marks." (X36), then "The rows are complete. Only the marks are missing." (X37), or "The checks did not finish. {m} of {n} elements have no mark." (X38) when some marks arrived, and "Try again" (X33), which works the marks out again while the rows stay. The three mark choices show no count and cannot be used (X105). The sort on the marks column stays usable, and the rows with "No mark" come last either way. A concept with no JSON Schema has no marks column, no mark filter and no strip, and one sentence stands over the table: "The concept **{concept}** has no JSON Schema, so nothing checks its elements from here." (X110). No concept on the owner's instance lacks a JSON Schema, so that state is a declared sample (B33). Each part this story adds shows its designed state in Light and in Dark (B34).

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. The marks column judges each element against the concept's JSON Schema node, joined to its header by `IS_THE_JSON_SCHEMA_FOR`.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`: the class thread through which a concept reaches its elements, as story 3 reads it.
- `39998:<SBA>:relationship-type`: the validation edge and the class thread's three types, which firmware names.

The Tapestry JSON is no concept. It sits in the Tapestry LMDB under the word's tapestryKey, and only the build writes it (D59). The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Every change to the graph, every publish and every read of a relay (D3). Building a word's Tapestry JSON stays on the Dashboard and in a firmware install, outside the Explorer.
- Every place but the Tapestry LMDB as the source of a mark (D59). Keeping a mark between visits (D57).
- The word page. It stays as story 5 built it, and story 6 (queue story 5) changes it beside this story. The journey of criterion 3 reads it as it stands.
- Opening a whole row with a disclosure triangle, and RS1 in a "Passes" cell (settled at planning, Q1). A visible hint on the unusable choices, the terms panel and every term hint (D58; settled at planning, Q2).
- The line RL2 under the word types reason, and a control that reinstalls installed firmware, as story 5 left them: that reason carries RL6 (D57, and story 5's Out of scope).
- A set's own Elements table, with no mark filter (queue story 12). "Preview", the list panel and its head "dog · Elements · Fails" (X191) (queue story 25). The trail and "Copy link" (queue story 7). The failure panel P15 (queue story 27). The rest of the narrow window and the keyboard rules (queue story 28).

## Open questions

**Settled at planning (2026-12-12).** The owner's answers:

- **Q1, opening a row.** B7 and the words file say that opening a row shows every reason, and RS1 for a pass, and no screen draws an open row. Story 3 left the row-level form to this story. The owner chose "Button in the cell (Recommended)" over "Whole row opens": X106 is a text button in the marks cell, as story 3's "and {n} more" is in the sets cell, and a "Passes" cell shows no reason in the table.
- **Q2, X105 while hints wait.** The words file gives the unusable mark choices the hint X105, and D58 builds no hint in the first version. The owner chose "Screen readers only (Recommended)" over "No X105 at all" and "Visible once by the filter": X105 is the accessible description of each unusable control, and nothing more shows on screen.
- **Q3, the check figures.** The owner chose "Owner's instance" over "Yes, staging (Recommended)" and "No reads now". The Product Owner read the owner's instance read-only (Planning evidence). The same answer gives no yes for reads on staging: the Architect asks again before any.

**The Product Owner's calls where the guides are silent.** The owner accepts or changes each at this gate:

- **The lines in an opened cell.** A "Fails" cell carries no line while closed (words file §4.2). Opened, it shows every reason with its line, as the word page's row does, so the open cell and the "seen from here" row read the same.
- **X111's {n}.** The words file gives X111 as the caption "while the Explorer works out the marks of one page". So {n} counts the words of the page in view whose marks have not arrived, and the filter's "Checked {m} of {n}" counts the whole concept. The caption goes once the page in view has every mark, and the filter keeps counting until every element is checked.
- **An address that carries a mark choice or the marks sort** while the marks arrive. The queue's note gives the sort's rule (the rows stay as a sort whose column still reads keeps them, under X77, until every element is checked). The choice follows the same rule, so the table never lists rows under a choice it cannot yet apply.
- **"and {n} more reasons" as a button** takes its visible words as its accessible name, as story 3's "and {n} more" does. The words file gives no accessible name with its object (§4.8), a words gap the book's close sends back.
- **A row whose mark did not arrive** after a failure ("No mark") counts under "All" alone.

**Engineering's, decided at Architecture:**

- **The cost of a mark for every element.** Each count covers every element of the concept, so the marks of a whole concept are worked out on each visit: in one read or per row, paged or not, within the 2 s bound that ADR 0003 measured the Elements read against. The owner's instance's largest concept, word, holds 2,929 elements, and memory fact 1,082 (Planning evidence). Staging holds about 3.9 million nodes, and the Nodes table was reverted there in TapestryProtocol/tapestry#411 after its read did not answer. So the Architect gives a timing check on a large concept before Review, and says how the marks behave on staging's largest concept. If a concept's marks cannot meet the bound, Architecture brings that back to the owner with the choices.
- **One rule for both pages.** The table's marks and reasons come from story 5's rules (ADR 0005 Decision 5), so the table and the word page cannot differ. That includes RS7's second form, which reads the word's marks against another concept's JSON Schema.
- **A concept with two JSON Schema nodes.** The word page shows a row for each (ADR 0005 Decision 2), and the table has one cell. The Architect brings back a choice that shows no false mark.
- **Shared code with story 6.** Story 6 (Loom A11.5) touches the word page and the marks code beside this story. Changes to files the two share stay small, and whichever pull request merges second merges staging in first.

**The owner's, standing as drawn until answered.**

- **Open question 6, point of view.** Every list reads from everyone's point of view (D57). Criteria: all of them.

## Planning evidence

On 2026-12-12 the Product Owner read the owner's instance with read-only calls, on the owner's yes: Zeus's `graph list-concepts` with counts, then for four concepts `graph list-elements` (every page) and `graph check-node` for each element, each with `pov=everyone`. The instance already serves story 5's reads. A planning script picked each element's check against the listed concept's JSON Schema node and built its reasons with this branch's own marks module, as the word page builds them. Nothing was written. The records are in `tmp/explorer-7/planning-reads/`, copied to the main checkout's `tmp/` before the worktree goes.

- **Sizes.** 98 concepts. The largest are word with 2,929 elements (1,408 on 2026-12-10), memory fact with 1,082, property with 470, set with 365 and graph with 284. The concept image holds none.
- **dog**: 1 element, Rover, which passes.
- **custom nip**: 11 elements, each passing.
- **physics glossary entry**: 55 elements, each passing. R3-ElementsChecking draws this concept at "Checked 12 of 55".
- **graph**: 284 elements (283 on 2026-12-08, as R3-GraphElementsFailing draws them). Each holds a Tapestry JSON and a build date. 5 pass: bot team, firmware, infinite harness, installed firmware and physics. 279 fail: 271 with "The field graph.graphType is missing." alone; 5 property tree graphs (of deployments, github accounts, tapestry glossary entries, repositories and ngit repositories) with five reasons each, the first "Its word types do not say it is a concept graph."; and tapestry protocol, test ontology and validation with RS7's second form, since each passes the JSON Schema of the concept tapestry. So a cell's first reason can rest on the word's mark against another concept. tapestry protocol now has a Tapestry JSON, so story 5's RS5 figure for it is behind.
- **Every element read had exactly one check against its listed concept's JSON Schema**, so no concept read here has two JSON Schema nodes.
- **No timing here bears on the page.** The script's 351 calls ran one at a time through the CLI, about 0.8 s each, most of it the CLI's own start and the trip to the instance. The Architect's timing check measures the page's own reads.

## Linked artifacts

- ADR: [0007-the-marks-of-a-concepts-elements-checked-in-batches.md](../../decisions/tapestry-explorer-read/0007-the-marks-of-a-concepts-elements-checked-in-batches.md)
- Test plan: [7-the-failing-words-of-a-concept.test-plan.md](7-the-failing-words-of-a-concept.test-plan.md)
- Review: [7-the-failing-words-of-a-concept.md](../../reviews/tapestry-explorer-read/7-the-failing-words-of-a-concept.md)

## Deviations

These are the build's own small calls, each logged at Implementation. No test changed at Implementation. The two larger ones, the bound for one request and `conceptsOf`, are ADR Amendment 2, which the owner ratified on 2026-12-12.

Server:

- **`clients/cli/skill/SKILL.md` names `graph check-elements`** in its Check row and its Check section. `help-matches-answers` HM23 requires the skill's jobs table to name every operation of the catalog. Neither the ADR nor the test plan named this file.
- **`check-node.js` imports `findingOf` from `./_check` without calling it,** because CE13 requires it to take all four moved functions from there.
- **`schemaNodesOf` always reads the json tag,** as Decision 1 words it. So `wordOf`, for `graph list-validation-nodes`, now reads the tag too and leaves it out of its answer, which is unchanged.
- **Statements 3 and 4 run only when some key is an element.** A call with no element sends three statements.
- **"Six statements at most" holds for `pov=everyone`.** With `pov=owner`, `resolvePov` adds its usual read, as in `check-node`, so a call on RS7's path sends seven. The file's header and the catalog row say so.
- **The compile cache keeps a compile that failed too** (`{ problem }`), so a broken schema is not compiled again for each element. Decision 1's "the same text never compiles twice" is read as governing "holds compiled validators only".
- **`_walk.js`'s `conceptsOf` opens with `UNWIND $keys`** so each key is an index seek (ADR Amendment 2). `_walk.js` was not in the Implementation notes.
- **At the merge with staging, the checks' order is `_word.js`'s `schemaOrder`.** Story 6 (Loom A11.5) merged first and moved `check-node`'s `checkOrder` to `_word.js` as `schemaOrder` (ADR 0006 Decision 3, pinned by its LF10), while this story had moved it to `_check.js`. One copy stays: `_check.js` no longer holds an order, `check-elements` sorts by `schemaOrder`, and CE13 asks `_check.js` for the three functions and two schemas left. The order itself is unchanged. The merge also counts both new reads in the catalog (24 graph reads, 88 operations) and STACK (69 built).

Page:

- **After a failure only the choice settles to "all";** the marks sort stays where it is. Decision 4's "and away from the marks sort" is applied to a concept with no JSON Schema alone: criterion 6 keeps the marks sort usable, and settling it away would undo each press.
- **While a mark choice is held, "Previous" and "Next" do not respond.** Decision 4's "as for a waiting column" is read with B34's rule that the pager doesn't respond under X77. The "Go to page" box, which shows only past 40 pages, still pages through the held name order, as it does under a waiting column since story 3 (review round 1, Noted).
- **The marks column sorts as empty while the marks arrive,** so a marks sort in the address keeps name order even after some marks land (criterion 5). The ADR names no value for it.
- **The strip's two lines go to `FailurePanel` as one title of two spans,** each on its own line. `FailurePanel` is unchanged; its doc names only a string or a parts list.
- **"Try again" resumes the same schedule.** Requests still on their way keep landing and count toward the three at once; only the failed requests' keys are asked again.
- **CP3 stands in the card's head from the first render,** as the Sets table's CP4 does, over the skeleton and over X107 too. X110 replaces it once the first answer lists no JSON Schema.
- **A key the answer holds no entry for counts as answered** and reads "No mark". The ADR names only entries that aren't elements or hold no check.
- **Column widths are Name 35%, sets 25%, marks 40%.** With no JSON Schema they stay at story 3's 45% and 55%. The ADR sets no widths.
- **`useMarks` reads `onReadStatus` through a ref,** as `useReadOne` does with `pick`, so a new callback restarts no request.
- **`.explorer-sr-only` uses literal `1px` values** rather than tokens: the standard pattern, as the app's own `.bs-sr-only` has it.

Seen at the browser run, for the book's close (story 5's words, unchanged here): RS7's first form with a constant that starts with a vowel reads "Its word types do not say it is a image."

## Evidence

**On staging (2026-12-12).** The story merged into staging at 20:28:55 UTC as `d8f9de289` (TapestryProtocol/tapestry#419), with `--match-head-commit` on the PR's head, `4dd38f655`. Story 6 (#418) had merged first; the branch took it in, as the Deviations record.
- **Before the merge:** CI passed on that head, every part and `stack-free`. The safe-to-merge check answered safe on its first attempt, at 20:28:42.
- **The deploy:** run 49022487427 succeeded, its deploy job taking 1 minute 28 seconds.

The smoke test passed signed out:
- **Readiness:** staging was stable after three polls, and Neo4j answered after three more.
- **Pages and public APIs:** all answered 200, `/explorer` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **A new bundle:** staging now serves `index-HyIfBtak.js`, where it served `index-BdJx0dgt.js` before. The new bundle holds CP3, X105, X243's "Fails first" and the read's address.
- **The API document:** it lists 51 graph paths, where it listed 50. The one added is `/api/tapestry/graph/check-elements`. Signed out, the read answers 401.

A Chrome session already signed in on staging then opened word's Elements table, read-only. Its reads answered, so the session is the owner's or an admin's. Word holds 521 elements: "All 521", "Passes 474", "Fails 47", "Could not be checked 0". Each visit sent six `check-elements` requests. The times below are the browser's, from the page's start:

| Visit | The rows (three list-elements pages) | Every mark (six requests, three at a time) | One request |
|---|---|---|---|
| 1, the first after the deploy restarted Neo4j | 726–1,768 ms | 1,795–2,645 ms: 850 ms | 97–583 ms, median 565 ms |
| 2 | 294–730 ms | 750–1,236 ms: 486 ms | 81–303 ms |
| 3 | 251–647 ms | 670–1,169 ms: 499 ms | 187–309 ms |

So Decision 8's 2 s bound for every mark held on each visit, and its 500 ms bound for one request held from the second visit on. The first visit after a start went over it, as Amendment 2 records: that is Neo4j planning each statement once.

The page then behaved as the story asks, and the console showed no error:
- **"Fails 47"** showed 47 rows and wrote `?choice=fails`. The first, Rover, fails on its third word type ("It holds “goldenRetriever”."). Rover's own page gives the same mark and reason under its title, against the JSON Schema of word, "seen from here".
- **`?sort=marks`** put Fails first: the first 25 rows all fail, under the button "Fails first".
- **`?choice=unchecked`**, a choice whose count is 0, opened "All 521" with 25 rows, and the address dropped the choice (review round 1, Blocking 1).
- Word's Overview still loads.

**On production (2026-12-12).** The story reached main at 21:21:05 UTC as `2f8655749` (TapestryProtocol/tapestry#424), a promotion pinned to staging's `f20db6b44` and merged with `--match-head-commit`. It bundled #419, its staging record #422, and story 6's production record #423.
- **Before the merge:** CI passed on that head, and `main-source-guard` passed. The safe-to-merge check answered safe on its first attempt, at 21:20:59.
- **The deploy:** run 49027763998 succeeded, its deploy job taking 1 minute 35 seconds.

The smoke test passed signed out:
- **Readiness:** production was stable after four polls, and Neo4j answered after eight more.
- **Pages and public APIs:** all answered 200, `/explorer` among them. Search returned hits. Odell's `get-user-data` answered 504, the expected outcome.
- **The bundle:** production now serves staging's `index-HyIfBtak.js`, where it served `index-BdJx0dgt.js`.
- **The API document:** it lists 51 graph paths, where it listed 50; the one added is `/api/tapestry/graph/check-elements`. Signed out, the read answers 401.

A Chrome session already signed in on production then opened word's Elements table, read-only, and its reads answered. Word holds 495 elements there: "All 495", "Passes 0", "Fails 495", "Could not be checked 0". Each fails with the same reason: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on 22 Nov 2026." That was the right mark for what the store held then. Ledger row `2026-12-12-production-lmdb-holds-no-tapestry-json`, opened minutes earlier by another session, traced why: until story tapestry-lmdb-protocol #5 the store lived where no volume held it, and nothing had built into its new place on the data volume since. Each visit sent five `check-elements` requests:

| Visit | Every mark (five requests, three at a time) | One request |
|---|---|---|
| 1, the first after the deploy | 1,923–2,817 ms: 894 ms | 194–610 ms |
| 2 | 775–1,176 ms: 401 ms | 188–210 ms |

Both bounds of Decision 8 held from the second visit on, as on staging. The console showed no error.

**After the store was built.** On the owner's yes, a derive-all filled production's store from 22:04 to 22:29 UTC, recorded by TapestryProtocol/tapestry#428, which closed that row. At about 00:30 UTC on 2026-12-13 the same signed-in session opened word's Elements table again: "All 495", "Passes 450", "Fails 45", "Could not be checked 0", the five requests spanning 442 ms. All 45 fail with "The field graphContext.elements is missing.", and none for an empty store.

Loom answered A11.6 "verified, weakly" on the merge: no teammate has reviewed it. The records are in the main checkout's `tmp/explorer-7/`.
