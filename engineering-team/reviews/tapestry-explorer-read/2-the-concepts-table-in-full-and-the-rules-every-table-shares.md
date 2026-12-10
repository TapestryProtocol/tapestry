# Review: Story 2, The Concepts table in full, and the rules every table shares (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-10
**Diff:** `git diff 94cd45b98..HEAD` on branch `claude/tapestry-explorer-read-2-d4c2b5`, HEAD `d04c79bd8`. `94cd45b98` is the merge base with `origin/staging`. The story (`2edfa42cf`) and the ADR (`ed9d624fd`) passed their gates, and `19d614302` merged `origin/staging` in. Two commits are under review:
- `abed281de`: the test plan and the failing tests. Two new suites (`test/tapestry-explorer-table-lib.test.js`, `test/tapestry-explorer-table.test.js`), one new operations suite (`test/operations/graph/list-concepts-placement.test.js`), the seed helper `test/helpers/conceptPlacementGraph.js`, the extended `test/helpers/conceptListGraph.js`, edits to story 1's suites, and two lines in `test/registry.js`.
- `d04c79bd8`: the implementation. `graph list-concepts` with `_conceptParts.js`'s placement read, the catalog row, `src/lib/explorerTable.js`, the new words and states, `ExplorerTable.jsx`, `Parts.jsx`, the rewritten `ConceptsTable.jsx`, `explorer.css`, `ui/vite.config.js`, the story's Evidence and Deviations, ADR Amendment 1, and three test corrections.

**Against:**
- story [`2-the-concepts-table-in-full-and-the-rules-every-table-shares.md`](../../stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md): its eight acceptance criteria, the Product Owner's calls, its Evidence and its Deviations;
- ADR [`tapestry-explorer-read/0002`](../../decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md): Decisions 1 to 7, the Consequences, the Implementation notes, and Amendment 1, which the owner ratified at the gate into Review on 2026-12-10;
- test plan [`2-…test-plan.md`](../../stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md);
- the product guides the story binds: `product-team/guides/tapestry-explorer-design-guide.md` and `tapestry-explorer-design-words.md`.

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the wrapper `tmp/explorer-2/safe-run.sh`: stub `curl` and `docker` first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a dead port, and `TAPESTRY_CONTAINER` unset. The browser checks ran headless against a fake server on this machine. No step read or wrote any instance.

**Method.** The Implementer and the Reviewer are the same session here, so two independent reviewers read the diff with no word of the Implementer's view: one on the server read and the shared modules, one on the page. Each read files only and ran nothing. They reported 21 findings. I checked each against the cited lines, and I ran the blocking ones and the scroll position in a browser. Every blocking finding below reproduced. The 21 become the 3 blocking and 12 non-blocking findings below: several small ones share an item, the server reviewer's open check figures are confirmed under Spec adherence, and the triangle's `transparent` edges stay as the usual way to draw a CSS triangle.

## Quality gates (run by reviewer, not trusted)

- [~] **Scoped gate, run `20261210T161922Z-14973-31dd`.** `npm run gate:status -- --label explorer-2-review` reads: `20261210T161922Z-14973-31dd [explorer-2-review] started 2026-12-10T16:19:22.498Z on d04c79bd — FAIL, exit 1, 3034 passed, 2 failed, 29 skipped, 190/190 suites; failed: operations/graph/describe-node`.
  - **The list** comes from the diff by story 1's method (`tmp/explorer-2/review/derive.js`, gitignored; ledger row `2026-11-21-scoped-gate-lists-built-by-hand`): CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched. That gives 37 registered suites, plus `tapestry-explorer-gate` by hand. `operations.test.js` runs its files as suites of their own, so 190 ran.
  - **The two failures** are describe-node's DN13 and DN18, which fail on this machine because `~/.tapestry/lmdb` exists. The story touches neither the operation nor its suite. With an empty `HOME`, run `20261210T162144Z-81575-2d77` passes describe-node 18 of 18.
  - **The story's own suites:** `operations/graph/list-concepts` 20/0/0, `list-concepts-placement` 14/0/0, `list-concepts-agent-through-cli` 1/0/0, `tapestry-explorer-table-lib` 14/0/0, `-table` 18/0/0, `-page` 37/0/0, `-lib` 8/0/0, `-wiring` 11/0/0, `-tokens` 9/0/0, `-gate` 19/0/0, `-menu` 13/0/0 (passed, failed, skipped). No skip falls in them.
  - **The stubs** printed no refusal.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [x] **Build.** `npx vite build` of HEAD in `ui/` succeeds. The UI's packages came from `npm ci` against the unchanged `ui/package-lock.json`, in the gitignored `ui/node_modules`.
- [~] **Browser run.** I rebuilt HEAD and reran the Implementer's scripted run (`browser-check.js`, headless Chromium through Playwright, a fake server). Its results match the story's Evidence line for line. That run fills the filter box at once and presses a sort only from page 1, so it misses Blocking 1 and Blocking 2, which a second run of mine shows (below).
- [ ] _Lint not configured; skipped._
- [ ] _Typecheck not configured; skipped._

## Spec adherence

- [x] **"Sits under".** CT1 and TC3 check the heading, the five readings and the bold names. LP4, LP6 and LP12 check the chain rule on the seed, ties and loops included.
- [x] **Concept headers with no superset.** LP1, LP2, LC3 and CT2 check every keyed header as one row, any author, 0, 0 and 0 with X92, and two rows for a shared name.
- [x] **Filter choices.** CT3, TC2 and TL5 check the four choices, their counts over the whole table, "All" pressed, `aria-pressed` and a choice of 0 disabled.
- [~] **The description and sorting.** CT4 and CT5 check AN2, `aria-expanded`, "Show all" and "Show less", X78, AN3 and `aria-sort`. A sort pressed while its column reads keeps the rows shown only from page 1 (Blocking 2).
- [x] **The total line and paging.** CT6, CT7, TL7 and TL8 check L20, X72, X75, Previous and Next, and "Go to page".
- [~] **The filter box and the address.** CT8, CT9 and TL3 to TL5 check the filter and the address both ways. Typing in the box drops keystrokes in a browser (Blocking 1).
- [x] **What every table shares.** CT16 and CT17 check the inert row, the sticky heading row and the scroll box. The browser run shows 48 px rows plus the line, tabular figures, and the table scrolling sideways in its box at 760 px (Amendment 1, item 3).
- [~] **Designed states.** CT10 and CT12 to CT15 check the bars, "Not read" under the strip, its "Try again", the absent count, X77 and X80 with "Clear the filter". The browser run shows each in Light and in Dark. "A table that already shows rows keeps them while … a sort … runs" fails from any page but the first (Blocking 2).
- [x] **The check figures.** The owner's instance does not run this read. The ADR lets review confirm the figures from the reads of the story's Planning evidence, so I ran the shipped `placementOf`, `choiceCounts`, `sitsUnderText` and `arrange` over the reads saved at Planning, 2026-12-10. They give:
  - 98 rows with 98 distinct keys;
  - the readings 1 is-word, 26 reaches-word, 13 outside, 52 under-none and 6 no-superset;
  - the choices 98, 27, 65 and 6;
  - tapestry: "Under graph, then word"; draft nip: "Under custom nip, then written content. Outside the concept word", with custom nip, written content and word in bold;
  - the six shared names on rows 36 and 37, 40 and 41, 43 and 44, and 76 to 81, so page 2, "26 to 50 of 98", holds the first three pairs.

  These figures rest on the shipped JavaScript over the saved reads. The two Cypher statements that gather those reads have run only on the test fake (Blocking 3).
- [x] **No behavior beyond the story,** except what the ADR, Amendment 1 and the Deviations record.

## ADR adherence

- [x] **Files match the Implementation notes,** with one move the Deviations leave out (Non-blocking 2). `routeAccess.js`, `openapi.yaml`, `/summaries` and AGENTS.md are untouched.
- [x] **Layering.** The rules sit in plain CommonJS under `src/lib` behind `@tapestry/explorerTable`, with the alias and the `commonjsOptions.include` entry in `ui/vite.config.js`.
- [x] **No new dependency.** `package.json`, `package-lock.json`, `ui/package.json` and `ui/package-lock.json` are unchanged.
- [x] **Decision 1.** `rowsOf()` matches every keyed `ConceptHeader` or `ListHeader` once, with no match on the class thread. The description comes from `headersByKey`, null for an empty one. The scope is `[counts, placement, pov.name]`.
- [~] **Decision 2.** `placementOf` (`_conceptParts.js:149`) follows the chain rule: breadth first, parents in name order, the word first, else the first top, else the last concept reached. The concept word is `firmwareUuid('word')`, with no key in the code. No input reaches a statement's text. The statements walk no element. The statements are unproven on Neo4j, and no placement page was timed (Blocking 3).
- [~] **Decision 4.** The shared module and piece hold B4's rules, but the sort that waits breaks "keeps the rows already shown" (Blocking 2).
- [x] **Decision 5.** The keys, the values, the order and `replace` match. An unreadable value opens at its default. A choice of 0 named by the address opens "All".
- [x] **Decisions 6 and 7.** The triangle, the clamp with its `measure` prop, the heading row and the words match. Every new string matches `tapestry-explorer-design-words.md` byte for byte.
- [x] **Amendment 1.** Its three items describe the code as built.

## Concept-graph integrity

- [x] Handles appear only as the read already gave them, `39998:<author>:<slug>`.
- [x] No concept definition changed, so no firmware reinstall.
- [x] Nothing re-reads BIBLE.md or firmware JSON for a concept.

## Things tests can't catch

- [x] No secrets, no person's name, no host and no 64-hex key in the diff.
- [x] No debug logging and no commented-out code.
- [~] Error paths: each read drops a late answer, and an unmount mid-read drops all of them. A controlled input fed through the router fails (Blocking 1).
- [~] Races: the three reads keep their own run counters. A sort pressed mid-read changes the page (Blocking 2).
- [x] Security: the one value that enters Cypher text is the checked integer `limit`.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] Copy matches the words file verbatim.
- [~] Tokens and designed states: one stacking order is a literal (Non-blocking 10), and the heading row's padding misaligns the terms (Non-blocking 9).

## Findings

### Blocking

1. **`ui/src/pages/explorer/ExplorerTable.jsx:188` with `ui/src/pages/explorer/ConceptsTable.jsx:168`: the filter box drops keystrokes and moves the caret.** The input's `value` is `view.filter`, read from the address, and each keystroke writes the address through `setParams(…, { replace: true })`. The app mounts `RouterProvider` (`ui/src/App.jsx:629`), and react-router 7.13.1 applies a navigation's state in `React.startTransition` (`ui/node_modules/react-router/dist/development/chunk-LFPYN7LY.mjs:6377`). React does not update a controlled input set in a transition in step with typing. In a browser against the fake server (`review-blockers.js`, headless Chromium):
   - typing "concept 01" with no delay between keys left "n01" in the box and `?filter=n01` in the address;
   - typing at 40 ms a key, then moving the caret after "c" and typing "x", gave "cxoncept 01" with the caret at the end, and the next "yz" landed at the end: "cxoncept 01yz".

   The node suites cannot see this: `test/helpers/jsxRender.js` is not React and applies an address write at once. The criterion "Typing in it lists only the rows whose name holds the typed text" fails for any reader who types at speed.
   **Asked change:** `ExplorerTable` keeps the filter text in its own state, updates the address from it, and takes a new value from `view.filter` only when the address changes from outside (a pasted address, "Clear the filter"). Fix it in `ExplorerTable`, since every later table mounts it. Record a browser check in the story's Evidence: typing at full speed, and an insertion mid-text that keeps the caret.

2. **`ui/src/pages/explorer/ExplorerTable.jsx:165-166, 177`: a sort pressed while its column reads replaces the rows shown with page 1.** `sortBy` writes `page: 1`. While the column reads, `shown` keeps the settled sort and direction from `settled.current` but takes the new page. In the browser, on page 3 ("51 to 75 of 98"), a press on Sets while the counts read ran changed the rows from concept 050, 051, 052… to bare, concept 001, concept 002… in name order, under "Reading rows 1 to 25…". ADR Decision 4 says such a press "keeps the rows already shown", and the criterion "Designed states" says "A table that already shows rows keeps them while a read for the next page, a sort or a filter runs." CT14 presses the sort from page 1 alone, where both behaviors show the same rows. It also tries "Next" only when enabled and never checks "Previous" (`test/tapestry-explorer-table.test.js:883`).
   **Asked change:** while the sorted column reads, the table shows the rows of the page and order it showed before the press, and the page clamp at `:173` writes nothing back from that held state. Then the table opens page 1 of the new order. The Tester adds a CT14 case from page 2 that asserts the rows stay, X77, and "Previous" and "Next" both disabled.

3. **`src/operations/catalog/graph/_conceptParts.js:65-77`: the two placement statements have never run on Neo4j, and no placement page was timed.** They run only through `test/helpers/pathCypherFake.js`, which takes a subset of Cypher. The links statement walks `<-[:IS_A_SUPERSET_OF*0..]-` with no bound from every superset, and both use aliases (`from`, `to`) used nowhere else in `src/`. The ADR's Consequences set the condition "if a warm placement page takes more than 500 ms at implementation, the Implementer brings the figures back". The story's Evidence holds no timing, and its browser run never reached a database. A statement Neo4j refuses would turn every "Sits under" cell to "Not read" and disable three of the four choices on every instance.
   **Asked change:** run both statements, and a warm `graph list-concepts` page with `placement` and `pov=everyone`, on a throwaway Neo4j with a graph of the owner's instance's shape (98 headers, 39 links), as ADR 0001's Measured run did, and record the plan and the time in an ADR 0002 Measured section. Running a database on this machine needs the owner's yes. If the owner prefers, the run takes place on staging after the merge and before any promotion, and the story's Evidence says so now.

### Non-blocking

1. **`src/lib/explorerConcepts.js:104-106`: a chain step with no name has no test.** The Deviations add it (X84 in plain text), and the "Sits under" sort reads those words. TC3 builds chains of named steps only. Optional: a TC3 case with a nameless step in a reaches-word chain and in an outside chain, checking `sitsUnderParts` and `sitsUnderText`.
2. **`ui/src/pages/explorer/ConceptsTable.jsx:171`: the Concepts table's `spec` lives in the page.** The ADR's Implementation notes put it in `explorerConcepts.js`. The move is sound, since the spec reads which column still reads, but the Deviations do not record it. Optional: one line in the Deviations.
3. **`src/lib/explorerTable.js:77, 114`: `arrange` and `totalLine` compare the choice with the literal `'all'`,** while `readView` and `viewParams` take the default from `spec.choices[0]`. A later table with other choices would filter wrongly. Optional: use `spec.choices[0]` throughout, or say in the module's header that the first choice is `all`.
4. **`src/operations/catalog/graph/list-concepts.js:133`: the description leaves out two parts of the chain rule.** It omits the last tie-break by tapestryKey, and the case where the walk meets only loops, which ADR Decision 2 gives as "the path to the last concept it reached". Agents read this text through `--help`. Optional: both clauses.
5. **`test/tapestry-explorer-table.test.js` (CT4): no test covers the 44 px space or the heading inset.** Removing `ExplorerTable.jsx:105` or the inset class fails nothing. Optional: assert the space on a row with no description beside a described one, and neither space nor inset in a table with no description.
6. **`ui/src/pages/explorer/ExplorerTable.jsx:214`: the scroll box keeps its scroll position across pages.** In the browser, scrolled to the bottom of page 1 (438 px), "Next" opened page 2 still 438 px down, so the reader lands mid-page. Optional, and cheap beside Blocking 2: scroll the box to its top when the page, sort, filter or choice changes.
7. **`ui/src/pages/explorer/explorer.css:305-308`: the sticky heading row can cover the focused control** when a reader tabs backwards through the box (WCAG 2.2, 2.4.11). Reasoned from the code, not seen. Optional: `scroll-padding-top` of the heading row's height on the box.
8. **`ui/src/pages/explorer/ExplorerTable.jsx:112`: "Show all" and "Show less" carry no `aria-expanded`,** and the total line at `:236` is no status region, so X77 is not announced. Optional: `aria-expanded={full}` now; the status region with story 28's B35 rules.
9. **`ui/src/pages/explorer/explorer.css:322, 333`: the heading row's padding misaligns the terms.** A heading term starts 8 px into its cell and body text 16 px (Table card, rule 4). With descriptions, "Name" stands at 48 px and the names at 52 px (rule 7). Optional: align by the cell's padding plus the control's width.
10. **`ui/src/pages/explorer/explorer.css:321`: `z-index: 1` is a literal stacking order.** Design call 78 gives stacking orders their own tokens. Optional: an Explorer token, or a note in the guide's token gaps.
11. **Smaller React and focus points.**
    - Two refs are written during render (`ConceptsTable.jsx:156`, `ExplorerTable.jsx:165`). Both latch one way, so a double render gives the same result.
    - The clamp is measured in `useEffect` (`ExplorerTable.jsx:88-90`). The first frame paints without "Show all", and a resize does not measure again.
    - Focus drops to the page when "Next" disables on the last page or "Clear the filter" leaves.
    - The address write rebuilds the whole query (`ConceptsTable.jsx:164, 168`), which drops parameters outside the table's view. Stories 20 and 22 add some.
12. **Stale words.** `explorer.css:435` says the filter row is 60 px high, which Amendment 1, item 2 changed. The story's Deviations say each suite's header names its correction, and the table suite names CT8's inline at `test/tapestry-explorer-table.test.js:718`.

### Harness friction

1. **The node suites cannot see React's or the router's runtime behavior, and the browser run filled the filter box at once.** Both blocking UI findings live in that gap. A new ledger row records it: OPEN.md row `2026-12-10-node-suites-miss-react-transitions`.

## Verdict

**CHANGES_REQUESTED.** Three blocking findings: the filter box drops keystrokes (1), a waiting sort replaces the rows shown (2), and the placement statements are unproven on Neo4j (3). The first two reproduce in a browser. The third needs a run, or the owner's call on where it runs. Everything else matches the story, the ADR and Amendment 1, and every check figure holds on the Planning reads.

## Round 2 (2026-12-10)

**Diff:** `git diff 63dbb4702..6eb2ae59c`, on top of round 1's base. Two commits:
- `a1e8e7229`: the tests for round 1's findings. TL9 to TL11 and two TC3 cases in `test/tapestry-explorer-table-lib.test.js`; CT4, CT6, CT9, CT14, CT15 and CT19 in `test/tapestry-explorer-table.test.js`, with a router stand-in that applies writes late. The test plan's "Review round 1 additions".
- `6eb2ae59c`: the fixes. `src/lib/explorerTable.js` (`withView`, `heldView`, `openBox`, `typeInBox`, `boxFollows`), `ExplorerTable.jsx`, `ConceptsTable.jsx`, `explorer.css`, the operation's description, ADR 0002's Amendment 2 and Measured section, and the story's Evidence and Deviations.

**Against:** round 1's three blocking and twelve non-blocking findings, the story, ADR 0002 with Amendments 1 and 2 (the owner ratified Amendment 2 at the gate into this round), and the test plan.

**Method.** As in round 1, two independent reviewers read the diff with no word of the Implementer's view. One read the code and the tests, and ran the round 1 tests against the five source files of `63dbb4702`. One audited the new records against the code, the measurement scripts and every log. I checked each finding against the cited lines, and I reproduced the two state findings by running the module.

### Quality gates (run by reviewer, not trusted)

- [~] **Scoped gate, run `20261210T165914Z-1800-52ff`** on `6eb2ae59`: `FAIL, exit 1, 3038 passed, 2 failed, 29 skipped, 190/190 suites; failed: operations/graph/describe-node`. The list is round 1's: the fix round touched no file outside round 1's diff. The two failures are DN13 and DN18, as in round 1. With an empty `HOME`, run `20261210T170137Z-68340-1bc5` passes describe-node 18 of 18.
- [x] **The story's table suites, run `20261210T171003Z-79854-73f7`:** 36 passed, 0 failed, 0 skipped.
- [x] **The new tests fail on the old code.** On a copy of the tree with the five source files of `63dbb4702`, the lib suite reads 14 passed, 3 failed (TL9, TL10, TL11) and the page suite 13 passed, 6 failed (CT4, CT6, CT9, CT14, CT15, CT19), each on its own check. TC3's nameless steps and CT4's space and inset checks pass on both, as guards.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean before and after this review's commit.
- [x] **Build and browser.** A fresh `npx vite build` succeeds. The scripted run matches round 1's line for line. The new script's output matches the story's new Evidence, apart from the gaps under Non-blocking 6.
- [x] **House rules.** The diff holds no 64-hex literal, no name of a person or host, and no new tooling.

### Round 1's findings

| Finding | Result |
|---|---|
| Blocking 1: the filter box drops keys | Fixed. The box keeps its text and the texts it sent. TL9 and CT19 under a late router, and the browser at 0 and 40 ms a key. Non-blocking 2 and 3 below are what is left. |
| Blocking 2: a waiting sort replaces the rows | Fixed. `heldView`, no page write while waiting, X77 from the target rows. CT14 from page 2, and the browser from page 3. Non-blocking 1 below is what is left. |
| Blocking 3: placement unproven on Neo4j | Run, and every row matched. The records misstate the server and the graph: Blocking 1 and 2 below. |
| Non-blocking 1 to 10 and 12 | Addressed as asked. |
| Non-blocking 11 | Partly. The resize measure has no recorded check (Non-blocking 6), and "Clear the filter" loses focus in a table with no filter box (Non-blocking 4). |

### Blocking

1. **The records misstate the Neo4j version.** The test plan's round 1 section (line 286) says the run used "A Neo4j Community server of the version the stack runs". The run used 2026.01.4 (`tmp/explorer-2/measure/guard.js`). The stack installs 5.26.10 (`Dockerfile:41`). ADR 0002's Measured section names 2026.01.4 and cites ADR 0001, but it leaves out what ADR 0001 says at line 279: the owner chose that server because Docker could not run `neo4j:5.26`. So "Both statements ran as written" holds on 2026.01.4 alone. Ask: correct the test plan; in the Measured section, name the stack's version, say the statements did not run on it, and record the owner's choice of this server (the owner chose "the throwaway local Neo4j" at the gate on 2026-12-10).
2. **The records present synthetic structure as the owner's.** The Measured section (lines 280 to 288) says the script wrote "the owner's instance's concept structure, as story 2's Planning reads saved it". Three parts of the seed come from `tmp/explorer-2/measure/seed.js`, not from the reads:
   - 20 of the 39 links go through a set (`i % 2`, line 71). The reads hold superset-to-superset links and no set.
   - The 158 sets, 0 to 3 below each superset, come from `j % 4` (line 83). The owner's instance holds 181 sets, and the reads hold none.
   - The elements stand on class threads, about 28,970 of them at the first size. The owner's instance holds 2,933 list items. Only the count of TapestryNodes matches.

   The story's Evidence (line 139) and the test plan (line 286) repeat "the owner's instance's shape". The conclusions survive, since the synthetic graph is the harder case: 59 links where the owner has 39, and about ten times the elements. Ask: say which parts came from the reads and which the seed made up, and why.

### Non-blocking

1. **`src/lib/explorerTable.js:137-140`: a filter or choice put back during a wait brings back the held page.** `heldView` holds `last.page` whenever the filter and the choice equal the last shown. On page 3, press Sets while the counts read, type "c", then delete it: the table shows page 3 again while the address says page 1. Reproduced: `heldView({filter:'', choice:'all', sort:'sets', dir:'asc', page:1}, last)` with `last.page` 3 returns page 3. That breaks Decision 4's "returns to page 1" for the length of the wait. Recommended now, since the round is open: hold the page only while the view's page is the one the wait began on, or update `last`'s filter, choice and page while waiting; and a TL10 case.
2. **`src/lib/explorerTable.js:156-161`: `boxFollows` keeps stale texts.** When the router lands on `seen` after a batch ("a", then ""), the early return keeps `sent` as `["a", ""]`. A later outside change to "a" is then taken as the box's own write, and the box stays empty over rows filtered by "a". Reproduced by running the module: the box ends `{"text":"","seen":"a","sent":[""]}`. Today only Back or Forward between two Explorer entries with the table mounted reaches it. Recommended now: check the last sent text before the `seen` return, and a TL9 case.
3. **`ui/src/pages/explorer/ExplorerTable.jsx:195`: only the filter rides across a pending write.** `change` builds the rest from the address's view. Press "Outside" and type before the router applies it, and the typing write carries `choice: all`. Reasoned from the router's code. Optional now. Stories with server paging meet it harder.
4. **`ExplorerTable.jsx:201-204`: focus after "Clear the filter" in a table with no filter box.** Under 11 rows the box is absent, but `?filter=zzz` still shows X80 and "Clear the filter"; focus then drops to the page. Optional: focus the card's heading or the table when there is no box.
5. **`ExplorerTable.jsx:298`: "Go to page" works while a sort waits.** "Previous" and "Next" do not. A page entered then opens after the read, and X77 names that page, where Amendment 2 says "page 1 of the new order". Optional: hold it too, or word Amendment 2 to match.
6. **The records claim checks that did not run.**
   - The test plan (line 275) says the browser run checks the clamp measured before paint and again on a resize. No script checks either, and node has no `ResizeObserver`, so `ExplorerTable.jsx:92-100` runs nowhere.
   - The test plan (line 284) lists headings "with descriptions and without". The log has a described table only.
   - The story (line 136) gives every other heading's alignment. The script measured Sits under's left edge and Sets' right edge.

   Ask: run what is claimed, or claim what ran.
7. **The Measured section's figures, read narrowly.**
   - The links statement made 5,698 database hits at 29,320 nodes and 1,217 at 202,000. "Under 6,000" hides the drop, and no plan says why. Give both.
   - The warm pages ran 22 to 39 ms. Give the range in place of "about 25 ms" (ADR line 310, story line 139).
   - A "page" there is one in-process call of the operation with `placement`. The Explorer's first load also sends the names read and the counts pages, which no run timed. Name what was timed.
   - The server's heap, page cache and auth settings left with its folder. The record keeps them in the ADR alone.
   - Both sides of the check use `placementOf` over the same reads, so it proves the statements read back the seeded structure, which Blocking 3 asked. It cannot see where the live graph differs from the reads. For example, the reads count 92 supersets where the owner's instance holds 96 Superset nodes, and the seed gives all 98 headers both header labels.
8. **Smaller points.**
   - The scroll reset runs in `useEffect` (`ExplorerTable.jsx:213-216`), so a new page can paint one frame at the old offset. `useLayoutEffect` avoids it.
   - The story's Deviations (line 143) say the departures from the ADR's text are Amendments 1 and 2. The spec's place (line 156) departs from the Implementation notes too.
   - Amendment 2, item 4 says an inset of `--space-12` leaves "Name" 4 px short. With the term's 8 px padding it would stand 4 px past the names.
   - The writing rules: "about" (ADR line 310, story line 139); passive voice at ADR lines 272 and 274 and story line 159; long sentences at ADR lines 278 and 284 and the test plan's line 286.
   - The ratification note for Amendment 2 waits for this review's commit.

### Verdict (round 2)

**CHANGES_REQUESTED.** The code answers every blocking finding of round 1, and its tests fail on the old code. Two record faults block: the test plan gives the wrong Neo4j version (1), and the Measured section presents synthetic links, sets and elements as the owner's structure (2). Both are wording fixes. Non-blocking 1 and 2 are small, reproduced state bugs with one-line fixes and one test each. I recommend fixing them in the same round. A round 3 can then check just those changes.

## Round 3 (2026-12-10)

**Diff:** `git diff 5d6693cfb..3f933dd99`. Two commits:
- `9897b1647`: TL12 in `test/tapestry-explorer-table-lib.test.js`; CT14's third case and CT19's last case in `test/tapestry-explorer-table.test.js`, with a key for each navigation in the `useLocation` stand-in and `nav.flush(n, true)`; the test plan's "Review round 2 additions".
- `3f933dd99`: `boxFollows` with the address's key, `ExplorerTable`'s `address` prop and the held view that follows what the table shows, `ConceptsTable`'s `location.key`; TL12's case for a repeated "default" key; ADR 0002's Amendment 2 and Measured section, the story's Evidence and Deviations, and the test plan's corrections.

**Against:** round 2's Blocking 1 and 2 and Non-blocking 1, 2, 6, 7 and 8. Non-blocking 3, 4, 5 and the scroll point of 8 stay optional, as round 2 left them. The owner ratified Amendment 2's changes at the gate into this round.

**Method.** One independent reviewer read this round's diff with no word of the Implementer's view. It ran the module under node for each sequence below, checked the new tests against the old module, and checked every new record against the logs. I checked its findings against the cited lines, and recounted the seed's sets.

### Quality gates (run by reviewer, not trusted)

- [~] **Scoped gate, run `20261210T173628Z-82640-9a41`** on `3f933dd9`: `FAIL, exit 1, 3039 passed, 2 failed, 29 skipped, 190/190 suites; failed: operations/graph/describe-node`. The list is round 1's: this round touched no file outside round 1's diff. With an empty `HOME`, run `20261210T173844Z-49552-be55` passes describe-node 18 of 18.
- [x] **The table suites, run `20261210T175203Z-55328-f6f9`:** 37 passed, 0 failed, 0 skipped. All eight Explorer suites, run `20261210T173228Z-69032-bc2e` on this round's code: 134 passed, 0 failed.
- [x] **The new tests fail on the old code.** TL12's sequences on the module of `5d6693cfb` keep `["a", ""]`, then leave the box empty. CT14's third case and CT19's last case fail in run `20261210T172908Z-61494-c500`, as the test plan records.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean before and after this review's commit.
- [x] **Browser.** The bundle the round's checks ran on holds the final `boxFollows`. Round 1's scripted run and round 2's typing script gave the same output as before.

### Round 2's findings

| Finding | Result |
|---|---|
| Blocking 1: the Neo4j version | Fixed. The plan and the Measured section name 2026.01.4, the stack's 5.26.10 and the owner's choice. |
| Blocking 2: synthetic structure presented as the owner's | Fixed. The Measured section splits what came from the reads from what the script made up, and says what the check proves. One count in the split is wrong: Non-blocking 1 below. |
| Non-blocking 1: the held page comes back | Fixed for writes the page renders one by one (Non-blocking 2 below). |
| Non-blocking 2: `boxFollows` keeps stale texts | Fixed with the router's location key. The test plan records why the suggested check fails CT19. |
| Non-blocking 6, 7 and 8 | Addressed. |

**`boxFollows` under the router.** With no loaders, the router completes each navigation within the keystroke that sent it, and React renders transitions queued on one state together. So a render under a new key shows every write sent so far. The reviewer ran the late render, several writes rendered once, an intermediate write, a write sent after typing, Back to an entry with the same filter, the first render under "default", and a new filter under a repeated "default": each comes out right. Two orders go wrong, and the router produces neither: an older navigation rendered after a newer one was sent.

**The held view.** `last` settles one render after `shown` changes, with no loop. The reviewer traced the wait from page N, a filter and a choice typed or changed and put back, "Go to page" during the wait, the read's end, and a second sort.

### Non-blocking

1. **ADR 0002, line 296: the set count.** The line reads "158 sets below the supersets, 0 to 3 under each". The seed puts 138 there (`j % 4` over 92 supersets, `seed.js:83`), and 20 more inside the links (`i % 2`, line 71): 158 in all. The element count on line 297, 28,972, already uses the right total. The reviewer rated this blocking under round 2's standard. I rate it non-blocking: it miscounts the script's own sets, it presents nothing of the script's as the owner's, and no figure or conclusion rests on it. Round 2's own text made the same slip. Ask: "138 sets below the supersets, 0 to 3 under each, ...; with the 20 in the links, 158 sets in all."
2. **ADR 0002, line 275, and CT14's third case: a filter typed and deleted in one render.** When React renders "c" and its delete together, `last` never sees "c", and the table stays on the held page while the address names page 1. That is what the table shows when nobody types, so no harm follows. But "a filter typed and deleted stays on page 1" holds only when each write renders. No test puts back a choice. Ask: word line 275 to match.
3. **A test case in the fix commit.** `3f933dd99` adds TL12's "default" case. The test plan records it with its red and green runs, but the suite's header does not, as round 1 named its corrections. The case adds to an approved test and changes none. The owner accepts it at this gate.
4. **Story, line 143: "4 distinct of 4 reads".** The first read came before any typing and is null. The run shows three keystrokes giving three new keys. Ask: say so.
5. **TL12's last case** pins round 2's defect as the rule for a table that passes no `address`. A later table read from the address that forgets the prop keeps stale texts. Ask: in `ExplorerTable`'s prop list, say a table whose view lives in the address passes it.
6. **Writing.** ADR lines 274 and 275 each add a sentence of 35 words.

### Verdict (round 3)

**PASS.** Both blocking findings of round 2 are fixed, and both state bugs are fixed and tested. The story's eight acceptance criteria hold as round 1 found them, and no change since breaks them. The six findings above change words and a comment. They are recommended before the story ships, as one commit with a check of just it.

### Check of round 3's fixes (2026-12-10)

`ebd6ef6e1` changes words in the ADR and the story, and comments in `ExplorerTable.jsx` and the lib suite's header. It changes no line of code. Each of round 3's six findings is addressed:

1. The Measured section counts 138 sets below the supersets and 158 in all, as `seed.js` makes them.
2. Amendment 2, item 2 says the table keeps the page it held when React draws a filter and its deletion together, as the reviewer's node run showed.
3. The lib suite's header names TL12's "default" case and where the test plan records its red and green runs.
4. The story gives three keystrokes and three keys, all different, and a history entry with no key before typing, as `round3-browser.log` reads.
5. `ExplorerTable`'s prop list says a table whose view lives in the address passes `address`, and what a table without it keeps.
6. Items 1 and 2 hold no sentence longer than 22 words.

The table suites pass 37 of 37 (run `20261210T180830Z-74248-6808`), and harness-lint is clean. The verdict stays **PASS**.
