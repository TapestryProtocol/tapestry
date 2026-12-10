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
