# Review: Story 3, One concept: its overview, elements and sets (round 1)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-10
**Diff:** `git diff beeaf7dc8..HEAD` on branch `feat/tapestry-explorer-read-3`, HEAD `2430435ac`. `beeaf7dc8` is the base taken from `origin/staging`. The stories (`d6e91025b`) and the ADR (`25ccf1205`) passed their gates. Three commits are under review:
- `3fd3dfc5c`: the test plan and the failing tests. Four new operations suites (`list-concepts-one`, `list-elements-sets`, `list-sets`, `list-tapestries`), the seed helper `test/helpers/conceptPageGraph.js`, two new page suites (`tapestry-explorer-concept-lib`, `tapestry-explorer-concept`), and additions to story 1's and 2's suites.
- `5ac22abe4`: the implementation. `graph list-concepts` with `concept`, `names`, `hasSuperset` and the placement's `steps`; `graph list-elements` with `sets`; the new reads `graph list-sets` and `graph list-tapestries`; the catalog and `docs/STACK.md`; `src/lib/explorerAddress.js` and `src/lib/explorerConcept.js`; the inner route table and the concept page with its Overview, Elements and Sets; the Concepts table's links; the story's Deviations.
- `2430435ac`: ADR 0003's Measured section, Decision 11's three reads.

**Against:**
- story [`3-one-concept-its-overview-elements-and-sets.md`](../../stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md): its eight acceptance criteria, the calls settled at planning, the owner's open questions as drawn, and its Deviations;
- ADR [`tapestry-explorer-read/0003`](../../decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md): Decisions 1 to 11, the Consequences, the Implementation notes and the Measured section;
- test plan [`3-…test-plan.md`](../../stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md);
- the product guides the story binds: `product-team/guides/tapestry-explorer-design-guide.md` and `tapestry-explorer-design-words.md`.

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the wrapper `tmp/explorer-3/safe-run.sh`: stub `curl` and `docker` first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here. So two independent reviewers read the diff with none of the Implementer's reasoning: one on the server reads and their shared modules, one on the page. Each read files only and ran nothing. Together they reported 18 findings and 2 checks of the test corrections. I checked each finding against the code, the story and the guides before it went in below. I ran the gate myself.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261210T232928Z-84986-2c33`.** `npm run gate:status -- --label explorer-3-review` reads: `20261210T232928Z-84986-2c33 [explorer-3-review] started 2026-12-10T23:29:28.462Z on 2430435a — PASS, exit 0, 4536 passed, 0 failed, 163 skipped, 257/257 suites`.
  - **The list** comes from the diff by story 2's method (`tmp/explorer-3/review/derive.js`, gitignored; ledger row `2026-11-21-scoped-gate-lists-built-by-hand`): CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched. That gives 93 registered suites. `operations.test.js` runs its files as suites of their own, so 257 ran.
  - **The skips** are live tests: the four `-live` suites and the live cases of suites that need a stack (`tapestry-per-concept-detail-views` H1 to H3, for one). No skip falls in the story's suites.
  - **The story's own suites** (passed, failed, skipped): `operations/graph/list-concepts-one` 15/0/0, `list-elements-sets` 13/0/0, `list-sets` 14/0/0, `list-tapestries` 14/0/0, `list-concepts` 20/0/0, `list-concepts-placement` 14/0/0, `list-elements` 30/0/0, `operations/catalog-counts` 15/0/0, `operations/help-matches-answers` 14/0/0, `tapestry-explorer-concept-lib` 13/0/0, `-concept` 15/0/0, `-lib` 8/0/0, `-table-lib` 18/0/0, `-table` 20/0/0, `-page` 37/0/0, `-wiring` 11/0/0, `-tokens` 9/0/0, `-menu` 13/0/0.
  - **describe-node** passes 18 of 18 in this run, DN13 and DN18 included.
  - **The stubs** refused `docker` seven times, each from a live case that then skips. `curl` was never called.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`.
- [x] **Build and browser run (the Implementer's).** `vite build` of `5ac22abe4` succeeds. Served with a fake API on a made-up graph, the Concepts table's links, the three tabs, the unknown-key page and the no-superset page rendered as designed. That run covered no narrow window, no Dark, no keyboard focus, no malformed key and no 409 path.
- [x] **Decision 11's measure** (ADR 0003, Measured): the word concept's Elements read took 1,335 ms cold over its 8 requests, under the 2 s bound. Each answer matched the seeded graph.
- [ ] _Lint not configured; skipped._
- [ ] _Typecheck not configured; skipped._

## Spec adherence
- [~] Every acceptance criterion has a passing test. Each criterion has its tests, and they pass. Two criteria still fail on cases their tests do not hold: Blocking 1 and Blocking 2.
- [~] No criterion is silently dropped. The Deviations record Blocking 1's call. It contradicts the story's own planning call Q3.
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Files changed match the ADR's implementation notes. Three page files beyond them (`KindLine.jsx`, `useTableView.js`, and the hooks in `readAll.js`) are logged in the Deviations.
- [x] Layering / module boundaries respected. Each read keeps its statements in its own file or in `_conceptParts.js`. The page reaches the server only through the addresses the wiring suite's S4 lists.
- [x] No new dependencies the ADR didn't authorize.

## Concept-graph integrity
- [x] Handles are in `kind:pubkey:slug` form. No assistant key is hardcoded: `firmwareUuid` finds the concepts word and tapestry, and LS13 and LT13 check that no 64-character hex appears.
- [x] Firmware reinstall called out (or performed) if concept definitions changed. No concept definition changed.
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable: the reads are graph operations.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging or `console.log`.
- [x] No commented-out code.
- [~] Error paths and edge cases handled where it matters. A malformed key is the gap (Blocking 2).
- [x] Concurrency / race conditions considered. A `live` flag guards each read's effect, and the page remounts on a new key, so a late answer never lands on another concept.
- [x] Security: every input reaches Cypher as a parameter. `limit` is checked as a whole number before it enters the statement text, and relationship types come from firmware.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling without an ADR.

## Product-guide adherence
- [x] Copy matches the words file. No string is retyped, and each takes its form for one or for many.
- [~] Design-guide patterns honored. Every value is a token and no color is raw. The Overview's cards and the page's reading state depart from the guide's measures (Non-blocking 1 to 4).

## Findings

### Blocking

1. **`ui/src/pages/explorer/ConceptOverview.jsx:109`, with `underLines` in `src/lib/explorerConcept.js:52`.** The concept names in "Under which concepts" stand as bold text. The story's planning call Q3 reads "Concept names, the counts of sets and elements, and the tabs are links now." The criterion "Under which concepts" keeps only set names as plain text, until queue story 12. Each step of the placement answer already carries its concept's tapestryKey, so each name has a page to open. The story's Deviations entry (line 133) records the opposite call. Case: on custom nip's Overview, "written content" opens nothing, and the reader climbs the chain only through the Concepts table. Asked change: each bold name of another concept in the card opens that concept's page through `conceptPath`, as the Concepts table's "Sits under" cell does through `sitsUnderParts`. The bold "word" of X97 opens through the placement answer's `word` (Decision 1). The name of the concept whose page this is can stay text. The Tester adds a test that reads the card's links. The Deviations entry goes.

2. **`src/lib/explorerConcept.js:84` and `ui/src/pages/explorer/ConceptPage.jsx:88`.** A key that is no tapestryKey at all reads as a failed read. `graph list-concepts` refuses such a key with 400 `invalid-input` before any lookup (`KEY_PATTERN`, `src/operations/catalog/graph/_nodes.js:50`). `pageOutcome` maps every status it does not name to `failed`. So `/explorer/concept/dog`, or a key cut short when pasted, reads "The Explorer could not read this concept." (X43). Its "Try again" fails the same way each time, and the page offers no way to the Concepts table. The criterion "Addresses" says an address whose key names no node shows X49, X50 and X51, and the guide's B24 says "an address the Explorer cannot read opens the node it names with no route, or the not-found state" (design guide, line 1511). The test plan fixed 400 as `failed`, and CC5 (`test/tapestry-explorer-concept-lib.test.js:356`) pins it, so the plan and the criterion disagree. ADR Decision 7 names no 400. Asked change: a 400 `invalid-input` on the input `concept` maps to not-found, so X50 names the key as written. The Tester corrects CC5 and adds the case to the page suite. The owner rules between the criterion and the plan at this gate.

### Non-blocking

1. **`ui/src/pages/explorer/ConceptOverview.jsx:113`, `:128` and `:154`, `ui/src/pages/explorer/explorer.css:655` and `:698`.** The Overview's cards depart from the guide's Mounted card. The card takes `--space-4` of padding, and the guide gives `--space-6`. Each title is an `h2` in the class `body`, and the guide gives the class `h4`. While a card reads, it shows two bars at 60% width, 8 px apart, with no caption. The guide gives the caption (X85) over three bars, 320, 240 and 96 px wide, 12 px apart (Mounted card; Skeleton with its caption). With no caption, assistive technology announces nothing while a card reads, which B34 asks of every part that loads on its own. Optional improvement: follow the Mounted card's measures and give each card its X85 caption.

2. **`ui/src/pages/explorer/ConceptPage.jsx:114`.** While the page's first read runs, the main area holds the caption alone. The guide's Page frame gives the caption (X85), one bar of 320 by 16 px for the title, and a mounted card with three bars. The caption also stands in its live region on the first render. The tables hold it back one render (`ElementsTable.jsx:38`, `SetsTable.jsx:40`) so that a screen reader hears it, and this page does not. Optional improvement: draw the Page frame's reading state and hold the caption back one render, as the tables do.

3. **`ui/src/pages/explorer/MoreList.jsx:21` and `ui/src/pages/explorer/explorer.css:316`.** A row whose cell holds "and {n} more" or "Show less" stands about 69 px high: the cell's `--space-3` padding, the 44 px button and the row's line. The guide sets a body row at 48 px plus its line, and the Table card gives a cell that holds a control `--space-0-5` and `--space-2` of padding. Case: any element in three sets or more, or a set inside three sets or more. Rows of two heights then mix in one table. Optional improvement: give a cell that holds the button the Table card's control padding.

4. **`ui/src/pages/explorer/ConceptPage.jsx:104`.** The K3 sentence has no width limit. The guide's Title block gives the sentence no more width than `--container-prose`. At full width it runs as one long line. Optional improvement: cap it at `--container-prose`.

5. **`src/operations/catalog/graph/list-concepts.js:171`.** The `/docs` description still says "With `placement`, each concept also carries { reading, chain }". The placement now carries `{ reading, chain, steps }`, and the rest of the paragraph describes `steps`. Optional improvement: name `steps` in that sentence.

6. **`src/operations/catalog/graph/list-tapestries.js:98` and `:107`.** A planned change moves `firmwareUuid` onto the installed-firmware reader. That reader's `conceptAddress` (`src/lib/installedFirmware.js:309`) answers a slug outside its 16-slug kernel only when the installed list names the header, and `tapestry` is outside the kernel. On an instance with no installed list, `firmwareUuid('tapestry')` would then answer null, and this read would return no rows and no refusal. Every concept's Overview would then read "No tapestry lists this concept." (X98), which is false there. Today's tests guard it in part: `conceptPageGraph.js` seeds no installed list, so LT2 to LT7 fail under that change unless its seed writes a list. Optional improvement: record the dependency for that change in `OPEN.md`, so its author adds `tapestry` to the kernel or keeps a path for an instance with no list.

7. **`src/operations/catalog/graph/list-tapestries.js:123`.** The loop that reads the tapestries in chunks of 200 never runs past one chunk in a test. The seed holds 8 tapestries. The loop reads correctly. Optional improvement: a test with `CHUNK` lowered, or a seed past one chunk.

### Notes

1. **`src/operations/catalog/graph/_conceptParts.js:56`.** For a set or superset, the refusal reads "pass it as set to list its elements". `graph list-concepts` and `graph list-sets` take no `set` input. Decisions 1 and 3 asked for `graph list-elements`' words, and LO6 pins them, so this is a wording call for the book's close.
2. **`src/operations/catalog/graph/list-concepts.js:227`.** `names.singular` falls back to the header's `name`, and the row's `name` is its `tapestryValue`, else its `name`. A header whose two differ shows one name as its title and another in "Names". This follows `graph describe-concept`, as Decision 1 asks.
3. **`src/operations/catalog/graph/list-concepts.js:208`.** The cursor scope adds `concept`, so a cursor issued before the deploy is refused. Decision 1 sets that scope. The Explorer reads every page in one pass.
4. **`src/operations/catalog/graph/list-tapestries.js:121`.** With `lists`, each request reads every tapestry the point of view keeps and parses its JSON. The cost grows with the tapestries and their size. The Measured section's 7 tapestries took 19 to 24 ms warm.
5. **`ui/src/pages/explorer/Tabs.jsx:14`.** A press on the tab in view opens its address with no query, so it clears that table's filter, sort and page. Back restores them.
6. **`ui/src/pages/explorer/MoreList.jsx:21`.** "and {n} more" and "Show less" repeat down a column with no accessible name that says which row they serve. The words file holds no AN string for them, so this goes to the book's close for the product team.
7. **`ui/src/pages/explorer/ConceptPage.jsx:97`.** After a 409, a resolve answer with no candidate titles the page "no name of its own" (X84).
8. **`ui/src/pages/explorer/ConceptOverview.jsx:81`.** While the counts read, the strip is a list of three items, each holding a hidden bar.
9. **`ui/src/pages/explorer/NotFound.jsx:12`.** The not-found page stands as the refusal block. The Page frame puts it in a mounted card. The criterion leaves the page to queue story 8.
10. **Loose ends.** `tabOf` (`src/lib/explorerAddress.js:27`) is tested and unused. The comment at `ui/src/pages/explorer/readAll.js:4` says each address the Explorer reads stands written in one file. The address of `graph list-concepts` stands in three: `ConceptsTable.jsx`, `ConceptPage.jsx` and `ConceptOverview.jsx`.

### The five test corrections

Each fixes a bug in its test and keeps what the test checked. The owner accepts or returns them at this gate.
- **LC4:** LC13 pins each row's keys, and LO7 pins the values of `names`.
- **LP6:** LP7 pins the placement's keys, and LO8 and LO9 pin the steps on two seeds.
- **LE27:** it still pins NODE's required keys and each schema, and allows `sets` alone beside them. ES11 checks `sets`.
- **CW3:** X43's "Fill slots" cell quotes "the" before its example, so the old first match could never pass. The test still pins the exact string.
- **`bodyRows`:** the suite's `isHidden` reads `props`, and the wrapper had none. No assertion changed.

### Harness friction
1. None new. The scoped gate list was built by hand again, under the existing ledger row `2026-11-21-scoped-gate-lists-built-by-hand`.

## Verdict

**CHANGES_REQUESTED.** Two blocking findings, each a conflict with the story's own words: the concept names in "Under which concepts" stand as text where the story makes them links (1), and a malformed key reads as a failed read where the criterion "Addresses" shows the not-found page (2). Both are small. The second needs the owner's ruling, because the approved test plan pins the opposite. The server reads, their counts and the page's routing match the ADR, the gate passes, and Decision 11's measure holds.

## Round 2 (2026-12-10)

**Diff:** `git diff 1fe123f9e..3fe8bea20`, on top of round 1's diff. Two commits:
- `0c5a3b0ca`: the tests for round 1's findings. CC5 corrected and CC7 in `test/tapestry-explorer-concept-lib.test.js`; CG3, CG8, CG9 and CG10 extended and CG16 added in `test/tapestry-explorer-concept.test.js`, with a record of each render's status regions; LT15 in `test/operations/graph/list-tapestries.test.js`. The test plan's "Review round 1 additions".
- `3fe8bea20`: the fixes. `src/lib/explorerConcept.js`, `ConceptOverview.jsx`, `ConceptPage.jsx`, the new `Reading.jsx`, `ExplorerTable.jsx`, `ElementsTable.jsx`, `SetsTable.jsx`, `MoreList.jsx`, `explorer.css`, `readAll.js`, the operation's description, a ledger row, ADR 0003's Amendment 1, and the story's Deviations.

**Against:** round 1's two blocking and seven non-blocking findings, the story, ADR 0003 with Amendment 1, the test plan, and the design guide. The owner ruled at the round 1 gate to fix every finding, and so for the criterion "Addresses" over the plan's CC5.

**Method.** As in round 1, two independent reviewers read the diff with no word of the Implementer's view. One read the code and the tests, and ran `underLines` and `pageOutcome` on every case under node. One audited the new records against the code and the logs. I checked each finding against the cited lines.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T000128Z-2551-e604`:** `PASS, exit 0, 4539 passed, 0 failed, 163 skipped, 257/257 suites`. The list is round 1's 93 suites: derived again from the branch's diff, it came out the same. The run stood on `0c5a3b0ca` with the fix round's files uncommitted, each last changed before the run started. `3fe8bea20` commits those files and adds only the test plan's results. The three new tests account for the three passes over round 1's count. describe-node passes 18 of 18.
- [x] **The new tests fail on the old code.** The page suite, in its corrected form, run on a copy of the tree with round 1's source files: 11 passed, 5 failed (CG3, CG8, CG9, CG10, CG16), each on its own check (`tmp/explorer-3/review/old-tree-r2.log`). LT15 passes on both: a guard of a loop that reads correctly.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean.
- [x] **Build and browser.** A fresh `vite build` succeeds. The Implementer's browser run is in the test plan; the figures fit the CSS (see Non-blocking 4 for the widths).
- [x] **House rules.** The diff holds no 64-hex literal, no name of a person or host, no ticket id, and no new tooling.

### Round 1's findings

| Finding | Result |
|---|---|
| Blocking 1: the names in "Under which concepts" are text | Fixed. Each bold name of another concept and each bold "word" of X97 link, and nothing else does. CC7, and CG8 with its links and a press on "word". The Deviations entry is gone. |
| Blocking 2: a malformed key reads as a failed read | Fixed, and narrow: 400 with `invalid-input` on `concept` only. CC5 corrected, CG3 with `dog` and `12345`. The owner's ruling is recorded. |
| Non-blocking 1: the cards against the Mounted card | Fixed: `--space-6`, `h2.h4`, the caption over bars of 320, 240 and 96 px. The caption after "Try again" is Non-blocking 1 below. |
| Non-blocking 2: the page's reading state | Fixed. |
| Non-blocking 3: a row with the more button stands 69 px | Fixed for names on one line: 49 px. Wrapped names: Non-blocking 2 below. |
| Non-blocking 4 to 7 | Fixed as asked. |
| Note 10, loose ends | The `readAll.js` comment is fixed. `tabOf` stays unused. |

### Blocking

1. **The records state four things that are false.**
   - ADR 0003, Amendment 1, item 4 (line 255): "the row keeps 48 px and a line" wherever `control(row)` is true. The story (line 145) and the test plan (line 325) record 69 px for names that wrap and 89 px for an open row of five, both with `control(row)` true. Ask: claim 48 px for names that fit one line.
   - The test plan's "Names this plan fixes" still gives `underLines` three arguments and parts `{ text, bold }` (line 52), and still says a 400 is `failed` (line 54). Both stand unmarked against Amendment 1 and the plan's own round 1 section. Ask: mark each as corrected in review round 1, as line 194 is.
   - The ledger row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` (line 13) says LT2 to LT7 fail under the planned change. LT6 expects no rows and passes then. LT15, added this round, seeds through `seedPage()` and fails. Ask: name LT2 to LT5, LT7 and LT15.
   - The test plan (line 326) names `fake-api-r1.js` in `tmp/explorer-3/browser/`. That name stands only in the main checkout's copy. Ask: name the main checkout's folder.

### Non-blocking

1. **`ui/src/pages/explorer/Reading.jsx:10` and `ConceptOverview.jsx:113`: a card's status region exists only while the card reads.** After a failed read, "Try again" mounts a new region, and `Reading` fills it one render later. React flushes a click's effects before the browser paints, so the region and its caption can reach the accessibility tree together, and the caption goes unannounced (B34). The tables and the page keep their region mounted in every state, so their captions land in a region that already stands. `Reading.jsx:7` claims a "Try again" is heard. The node harness does not model React's effect timing, so no suite can tell the two apart. Optional improvement: keep each card's region mounted in every state, as `ElementsTable.jsx` does, and check its hold-back after the retry press in CG8 and CG9 as a guard.
2. **`ui/src/pages/explorer/explorer.css:380`: wrapped names in a control cell start 2 px under the row's line.** The control padding fits a one-line cell. In a row whose names wrap, or an open one, the first line of names sits 2 px under the row's line, where a text cell's sits 12 px under. The guide's rule 4 speaks of a cell that holds a control alone. Optional improvement: record it for the book's close.
3. **ADR 0003, Amendment 1, items 1 and 2.**
   - Decision 7 (line 139) still says the page read "answers one of four ways". Item 1 adds an answer to the not-found outcome, and the outcomes stay four. Say so.
   - Item 2 names no Decision it changes. The links belong with Decision 6's bullets, and `underLines` with Decision 10. Decision 1 (line 71) says "A page links the bold 'word' of X88", which item 2 keeps as text on the word's own page. Say that Decision 1's sentence means the Concepts table.
4. **The test plan's records.**
   - The browser list says "at 1440 px unless named", and gives "a 976 px main area". At 1440 px the main area is 1,232 px. The cards, the reading states, the malformed key and the sentence were measured at a window of 1,024 px. The row heights were measured at 1,440 px. The line "At 800 px the long set names … wrap" also stood at 1,024 px. Ask: name each width.
   - The "Verification, before the fix round" block has no log behind its lib and list-tapestries figures, and its page figures come from the suite's first form. Ask: keep a log of a run of `0c5a3b0ca`'s own tests on round 1's source files.
   - "After the fix round" calls the gate a run "over the branch". Name the tree it stood on.
   - Line 284 holds a passive ("Each region is now named by"), and the browser list runs long chains of clauses.
5. **The ledger row points nowhere for "A planned change".** Its author has no way to this row. Ask: name the installed-firmware reader's ADR, `graph-operations-first-slice/0080`, as where the reader stands.
6. **Smaller points.**
   - The story's Deviations (line 145): a row stands 49 px; its cell is 48.
   - The records say the owner ruled to fix every finding. The ten Notes stay for the book's close, apart from note 10's comment. Say so.
   - `explorer.css`'s comments say a bar "stands on a card only" (line 389) and "never runs past its card" (line 713). The page's title bar stands on the page ground.

### Notes

1. **`test/tapestry-explorer-concept.test.js:1187`.** CG10's check that the reading card goes passes while a stuck card holds any text, and nothing checks that the title bar goes. A check for no `explorer-bar-long` after the answer would catch both.
2. **`ConceptOverview.jsx:35`.** `UnderLine` repeats the Concepts table's `SitsUnder` (`ConceptsTable.jsx:53`). One shared component would keep the two in step.
3. **The fix commit changed a test helper.** `heldBack` moved from a count of regions to a region named by its card. The Deviations record it for the owner. It still fails on round 1's code, and on a regression that drops the hold-back.

### Harness friction

1. None new. The node harness's blind spot for React's effect timing (Non-blocking 1) is OPEN.md row `2026-12-10-node-suites-miss-react-transitions`.

### Verdict (round 2)

**CHANGES_REQUESTED.** The code fixes every round 1 finding, the gate passes, and the code reviewer found no blocking defect. The records do not yet match the code: four statements are false (Blocking 1), and the plan's evidence lacks a log for part of its "before" block. Each ask is a line or two of prose, plus one optional code change (Non-blocking 1) that follows the tables' own pattern.

## Round 3 (2026-12-11)

**Diff:** `git diff 01fb0cc50..9cca4dde3`, on top of round 2's diff. Two commits:
- `536aea39a`: the tests for round 2's findings. `cardRegion` and `heldBack` from a render; new checks in CG8, CG9, CG10 and CG15 of `test/tapestry-explorer-concept.test.js`. The test plan's "Review round 2 additions".
- `9cca4dde3`: the fixes. `Reading.jsx` exports `Status` and `Bars`; `ConceptOverview.jsx` keeps a `Status` right after each card's title; `Parts.jsx` draws the links of parts, and `SitsUnder` and `UnderLine` are gone. ADR 0003's Amendment 1 corrected and Amendment 2 added, the story's Deviations, the test plan, the ledger row and two CSS comments.

**Against:** round 2's one blocking and six non-blocking findings and its Notes 1 and 2, which the owner ruled to fix at the round 2 gate. The story, ADR 0003 with Amendments 1 and 2, the test plan and the design guide.

**Method.** As before, two independent reviewers read the diff with no word of the Implementer's view: one the code and the tests, one the records against the code and the logs. I checked each finding against the cited lines and the session's record of the browser runs.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T002833Z-30657-844d`:** `PASS, exit 0, 4539 passed, 0 failed, 163 skipped, 257/257 suites`, on `536aea39a` with the fix uncommitted. The list is round 1's 93 suites, derived again. describe-node passes 18 of 18.
- [x] **The new tests fail on the old code.** On `3fe8bea20` the page suite reads 13 passed, 3 failed (CG8, CG9, CG15), each on its own check (`tmp/explorer-3/review/r2-tests-before.log`).
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean.
- [x] **Build and browser.** `dist5` builds clean. `tmp/explorer-3/browser/r2-measures.log` holds each measure with its window's width, at 1,440 and 1,024 px. The failed card's region is the same node that takes the caption after "Try again", in both cards.
- [x] **House rules.** No 64-hex literal, no name of a person or host, no ticket id, no new tooling.

### Round 2's findings

| Finding | Result |
|---|---|
| Blocking 1: four false statements | Three fixed. The ledger row's list of tests is still short (Blocking 1 below). |
| Non-blocking 1: the cards' status regions | Fixed. The region keeps its place and its node in every state, as the tables' do. The code reviewer found nothing to change. |
| Non-blocking 2: wrapped names in a control cell | Recorded for the book's close. Note 1 below. |
| Non-blocking 3: Amendment 1, items 1 and 2 | Fixed in substance. Non-blocking 1 below is wording. |
| Non-blocking 4: the plan's records | The logs, the trees and the prose are fixed. The widths are fixed for round 2's run only (Blocking 2). |
| Non-blocking 5 and 6 | Fixed. A third comment and a test title still promise 48 px (Non-blocking 2). |
| Notes 1 and 2 | Taken. Non-blocking 5 below asks for firmer checks. |

### Blocking

1. **`ledger/2026-12-10-tapestries-read-needs-tapestry-in-kernel.md:13` leaves out LT9.** LT9 reads `main()`, which seeds through `seedPage()`, and asks for string cursors (`test/operations/graph/list-tapestries.test.js:261-263`). With no header, `list-tapestries.js:97-105` answers a null cursor, so LT9 fails under the planned change. Round 2's own list missed it. Ask: name LT2 to LT5, LT7, LT9 and LT15.
2. **No record shows the widths of round 1's browser run.**
   - The story (line 152) says the plan "names each browser width … and keeps a log of each run it cites". Round 1's run kept no log.
   - The plan's round 1 list still opens "at 1440 px unless named" (line 318), and its line "At 800 px" (line 329) stands unmarked.
   - The session's record shows that run set the window once, to 1,440 by 900 px. The browser pane drops a set size when a turn ends. No call set 1,024 or 800 px. So round 2's Non-blocking 4, which placed some measures at 1,024 px, rests on no record either. The 976 px main area fits a window of 1,024 px, the pane's own size.

   Ask: say in the round 1 list that its widths have no record, and that round 2's run repeats every measure at a named width. Limit the story's sentence to what holds.
3. **ADR 0003, Amendment 1, item 4 (line 256): "Each line of names past the first adds 20 px" is false.** At 1,440 px the open Elements row holds two lines of names and "Show less" on a third line, and stands 89 px (`r2-measures.log`). The line that holds the button stands 44 px and every other line 20 px. Ask: state that rule.

### Non-blocking

1. **ADR line 248: "The page read still answers one of four ways."** The 400 is a fifth answer. The outcomes stay four. Say so.
2. **The 48 px promise stands in three more places.** `explorer.css:377` ("so its row keeps 48 px and a line"), `ExplorerTable.jsx:25-27`, and CG16's title ("keeps its row at 48 px, open or closed"). Rows of two and three lines stand 69 and 89 px. Ask: say a row of one line.
3. **The test plan's round 2 section.**
   - Line 341, CG15's row: "draw no links of their own" is false as written. Both files draw other links. The test checks the links of parts.
   - Line 345: "The suite runs whole on CG8's first slug only" misreads the log. All 16 tests ran; CG8 stopped at its first slug.
4. **Writing.** ADR line 265 "may not announce" is a hedge. `Reading.jsx:10` "and is heard too" is passive. ADR line 246 says "Review round 2 corrected the record"; the fix round did.
5. **The tests' reach.**
   - CG8 and CG9's message after the press (`test/tapestry-explorer-concept.test.js:1147`, `:1193`) says the caption stands "in the region that stood empty in the failed card". The harness cannot tell a kept node from a new one, and that check passes on round 1's code too. The failed card's region check pins the fix. Word the message to what it checks.
   - CG10 (`:1220`) checks that the three bar classes are gone after the answer, and never that they stood before it. A rename would pass it with a bar left behind. Check them while the page reads.
   - CG15's guard (`:1441`) catches a copy only when its variable is `p`. Match any name.

### Notes

1. **Two figures for one fact.** The ADR (line 257) and the story (line 145) say wrapped names start "under 2 px of padding". The plan says "4 px under the cell's top". The padding is 2 px and the text's box starts at 4 px. Say which each measures.
2. **The ratification point moved.** The ADR now sends Amendment 1 to "the gate after review round 3", and the story (line 141) still has the `heldBack` correction accepted "at the gate into review round 2". That gate ruled to fix every finding and settled neither. Say so, and name the gate where the review passes.

### Harness friction

1. The browser pane drops a set window size when a turn ends. A browser run that spans turns keeps its widths only when each measure records `innerWidth`, as round 2's run does. No ledger row: the practice lives in this story's records.

### Verdict (round 3)

**CHANGES_REQUESTED.** The code fixes every round 2 finding, and the code reviewer found nothing to change. The gate passes. Three records still state what no record supports: the ledger row's list of tests, the widths of round 1's browser run, and the ADR's rule for row heights. Every ask is a line of prose, two comments, a test title and three firmer test checks.

## Round 4 (2026-12-11)

**Diff:** `git diff 27f6a6f97..4c496b60b`. `452932af3`: firmer checks in CG8, CG9, CG10 and CG15, CG16's title, and the test plan's "Review round 3 additions". `4c496b60b`: corrections to ADR 0003's amendments, the story, the plan and the ledger row, and three comments.

**Against:** round 3's three blocking and five non-blocking findings and its two Notes, which the owner ruled to fix at the round 3 gate.

**Method.** A check of just this fix round. One independent reviewer read the diff against round 3's asks, the code, the logs and the file times, and ran the CG15 guard by hand. I checked each finding against the cited lines.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T004259Z-36648-c456`:** `PASS, exit 0, 4539 passed, 0 failed, 163 skipped, 257/257 suites`, on `452932af3` with the seven corrected files uncommitted. The list is round 1's 93 suites.
- [x] **The page suite** reads 16 passed, 0 failed (`tmp/explorer-3/review/r3-tests.log`). The Explorer's suites read 175 passed, 0 failed, 10 skipped across 11 (`r3-fix-suites.log`).
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean.
- [x] **House rules.** No 64-hex literal, no name of a person or host, no ticket id, no new tooling.

### Round 3's findings

| Finding | Result |
|---|---|
| Blocking 1: the ledger row leaves out LT9 | Fixed. The list is right; Non-blocking 3 below is its defining clause. |
| Blocking 2: round 1's browser widths | Fixed in the plan. The story's sentence still claims too much (Blocking 1 below). |
| Blocking 3: the ADR's rule for row heights | Fixed in the ADR. It fits 49, 69 and 89 px. The story still says otherwise (Blocking 2 below). |
| Non-blocking 1 to 4 | Fixed. |
| Non-blocking 5: the tests' reach | CG8, CG9 and CG15 fixed. CG10's message claims more than it checks (Non-blocking 2 below). |
| Notes 1 and 2 | Fixed. |

### Blocking

1. **The story (line 152) says the plan "keeps a log of each test run it cites".** The plan cites runs with no log of their own: the Test Design run (line 267), round 1's first run (line 314 says so), and round 1's suite figures after the fix (line 316). Ask: say the plan keeps a log of each run from review round 2 on, and names the runs before it that kept none.
2. **The story (line 145) says a row whose names wrap "stands 69 px".** At 1,440 px the open Elements row wraps its names to two lines, puts "Show less" on a third, and stands 89 px (`r2-measures.log`). Ask: give the ADR's rule, a line of 44 px for the button and 20 px for each other line, or the two figures with their line counts.

### Non-blocking

1. **The plan (line 331) says round 2's run "repeats every measure at a named width".** It took no measure at 800 px. Say every measure but that one.
2. **CG10's check while the page reads (`test/tapestry-explorer-concept.test.js:1215-1216`).** Its message says "the title bar and the card's bars carry the classes". `barsOf` asks only that each class stand somewhere, and the card's bars alone carry all three. A renamed title bar passes it, and then the check after the answer misses that bar. Check that the title bar carries `explorer-bar-long`.
3. **The ledger row (line 13): "the tests … that read the firmware concept tapestry fail".** LT6 and LT10 to LT12 read it too, and pass. Say "the tests that need the header".
4. **Counts and claims.** The story (line 154) says the round changed "two comments"; it changed three. The plan (line 386) says "The round changes no code, only comments"; `452932af3` changed test code. It also says "each file last changed before the run started", and the plan itself changed after. Say "each file but this plan".

### Notes

1. The CG15 guard misses a `<Link` whose props hold an arrow function before `to`, since `[^>]*` stops at `=>`. No such copy exists, and CG8 and the table suite render the links. No ask.

### Harness friction

None new.

### Verdict (round 4)

**CHANGES_REQUESTED.** The code has needed no change since round 2, and the gate passes. Two sentences of the story still state what the records contradict: that every cited run has a log, and that a wrapped row stands 69 px. The rest is wording and one firmer check.

## Round 5 (2026-12-11)

**Diff:** `git diff 696f5c2ab..75f9b6b8d`. `3d46a249c`: CG10 checks that the title bar carries `explorer-bar-long`, and the test plan's "Review round 4 additions". `75f9b6b8d`: corrections to the story, the plan and the ledger row.

**Against:** round 4's two blocking and four non-blocking findings, which the owner ruled to fix at the round 4 gate.

**Method.** A check of just this fix round. One independent reviewer read the diff against round 4's asks, every log and gate record the new text cites, and the file times. It listed every test run the plan cites. I checked each finding against the cited lines.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261211T005552Z-34917-a235`:** `PASS, exit 0, 4539 passed, 0 failed, 163 skipped, 257/257 suites`, on `3d46a249c` with three files uncommitted. The list is round 1's 93 suites, byte for byte.
- [x] **The new check bites.** With the title bar's class renamed, the page suite reads 15 passed, 1 failed, CG10 on the new check (`tmp/explorer-3/review/r4-bite.log`). On the branch it reads 16 passed, 0 failed (`r4-tests.log`).
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean on the final tree.
- [x] **House rules.** No 64-hex literal, no name of a person or host, no ticket id, no new tooling.

### Round 4's findings

| Finding | Result |
|---|---|
| Blocking 1: the story's claim of a log for each cited run | Fixed. The plan now names the logs of the Test Design run (`red-final.log`) and of round 1's figures after the fix (`gate-r2.log`). Every cited suite run names a log, apart from round 1's first, which says it kept none and names the run that repeated it. |
| Blocking 2: the story's 69 px row | Fixed. The story gives the ADR's rule and both heights. |
| Non-blocking 1 to 4 | Fixed. Non-blocking 1 below is a new miscount in this round's own paragraph. |

### Blocking

None.

### Non-blocking

1. **The story (line 156) says the round corrects "two sentences of this story".** It corrects three: lines 145, 152 and 154. Round 4 rated the same kind of miscount non-blocking. Say three.
2. **The plan (line 396) says "The story's last sentence and this plan changed after the run started."** The files are right: the story changed at 00:56:03 and the plan at 00:58:29, after the run's start at 00:55:52. The story's last sentence is its "Linked artifacts" entry, which the round left alone. Say "the story".
3. **Two checks the records cite have no log.** The plan (line 396) says harness-lint reads the story and the plan clean after their change, and names no log. Round 3's table (line 381) cites a run by hand of the CG15 guard, with no log either. The story's "One test run kept no log" holds for the suite runs. Say so, or say each of the two kept none.

### Notes

1. The plan cites the gate runs of rounds 2 to 4 by run id. Their records stood only in the worktree's `tmp/gate-runs/`. I copied the six the records cite into the main checkout's `tmp/gate-runs/`, so they outlast the worktree.
2. **At this gate the owner ratifies ADR 0003's Amendments 1 and 2, and accepts or returns the corrected `heldBack` helper**, as the ADR and the story say.

### Harness friction

None new.

### Verdict (round 5)

**PASS.** The code has needed no change since round 2, round 3's code reviewer found nothing to change in it, and the scoped gate passes. Every acceptance criterion has its tests in the plan's table, and each passes. The records now agree with the code and the logs. Three non-blocking findings remain, each a word or a clause.

**Completion detection.** The story's book, `tapestry-explorer-first-version`, holds 28 queue stories in five epics. Stories 1 to 3 of `tapestry-explorer-read` are done, and story 4 waits to be built. The book is not complete, so there is no close to offer.

### Check of round 5's fixes (2026-12-11)

The owner ruled to fix round 5's findings before the story ships. `a834d6108` changes words in the story and the test plan and changes no line of code or test. One independent reviewer checked it against round 5's asks, the logs and the file times. Each of round 5's three findings is addressed:

1. Round 4's paragraph in the story counts three corrected sentences, as `75f9b6b8d` shows.
2. The plan says the story and the plan changed after round 4's gate run started.
3. Two checks repeat with a log. CG15's guard, run by hand with the regex the test file holds, reads as round 3 says (`tmp/explorer-3/review/cg15-guard.log`). harness-lint reads clean on the final tree (`r5-lint.log`).

The check found one more count off by one. The story's "Three runs kept no log" spoke of every run the plan cites, and round 1's browser run kept none either. `c96f074e7` limits the sentence to suite runs and checks, which the three it names are; the story's next sentences cover the browser runs. It also rewords two phrases the check found unclear. harness-lint is clean after it.

The code has not changed since round 2, so the scoped gate of round 5 stands. The verdict stays **PASS**.

**At the gate (2026-12-11):** the owner ratified ADR 0003's Amendments 1 and 2 and accepted the corrected `heldBack` helper. The story ends Done on its branch.

### The merge of staging and its fix (2026-12-11)

Before the PR, `6820499f1` merged staging into the branch. Its one conflict was the catalog's "At a glance": staging adds `graph batch`, and the branch adds `graph list-sets` and `graph list-tapestries`, so it counts 77 operations, 14 graph reads and 31 graph writes. `docs/STACK.md` reads 57 built of 77 planned.

The scoped gate on the merge, run `20261211T012021Z-4505-3856`, failed 8 tests. Staging's story `graph-operations-first-slice` #93 moved `firmwareUuid` onto the installed-firmware reader, and `list-tapestries` names `tapestry`, outside the reader's table of slugs code names. This is the failure the ledger row `2026-12-10-tapestries-read-needs-tapestry-in-kernel` foresaw. The owner ruled to add `tapestry` to that table, which is apart from the firmware's kernel of four concept headers. `9d0f9ab39` changes the tests that pin the table's size, and `b14f87d7f` adds the slug, ADR 0003's Amendment 3 and notes on ADRs 0080 and 0093, and closes the ledger row.

One independent reviewer checked the merge and the fix:

- The change is complete. `KERNEL.slugs` is read in `conceptAddress` alone, so `tapestry`'s address is the one answer that changes. No other suite pins the table's size, and the helper's added header and superset change no other suite's answer.
- The merge's counts are right, by the catalog's rows and the declaration files.
- The records' figures match their logs, apart from one sentence of the test plan. It grouped GN11's failure with IH3's, and said each failure names `tapestry`, where IF3's and IH2's print the table without it. The fix commit corrects the plan. `9d0f9ab39`'s message keeps the claim.

The scoped gate on `b14f87d7f`, run `20261211T014628Z-21876-9000`, reads PASS: 4,707 passed, 0 failed, 163 skipped, 267 of 267 suites. The verdict stays **PASS**.
