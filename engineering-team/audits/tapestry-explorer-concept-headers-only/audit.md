# Build Audit: Tapestry Explorer, the picture "Concept headers only"

**Book:** `engineering-team/audits/tapestry-explorer-concept-headers-only/book.md`
**Date:** 2026-12-21
**Branch / commit range:** `d8e00a18d..96e4d6c02` on `A11.35-concept-headers-only`. The whole story is in that range, `b20358732` (story) to `96e4d6c02` (the last merge of staging). It reached `staging` in TapestryProtocol/tapestry#536, merge commit `70989fa05`, on 2026-12-21 at 00:47 UTC.
**Provenance:** PRD-backed (`product-team/prd/tapestry-explorer.md` §5.7, D63 to D77)
**Confidence:** high. The anchor is the PRD and the design round, the book has one story, and the code, its review and the deploy are all on `staging`.

> The as-built record: what the Explorer *is* now. It proposes nothing; `prd-addendum.md` does that.

## 1. What shipped

- **A second picture in a graph's tab "Picture", "Concept headers only".** Two choice links under the card's title switch between it and "Concepts with their supersets" (X248), and the tab opens on the first picture, unchanged. The second picture draws one card for each concept header in the graph in view, the whole graph's or one tapestry's own, with three kinds of line between them: SUBSUMES, solid, and HAS_INSTANCE, dotted, run down, and PROVIDES_VALUES_FOR, dashed, runs sideways, all in one gray. `stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`
- **The lines are worked out when the picture opens, and stored nowhere (D63).** They are nearest-only: a line joins two concepts only where no third concept stands between them (D66). The picture reads none of the 237 one-off edges of these three types stored on david.tapestry.ninja.
- **Hubs fold into a count on their card (D65, D71, D73).** The lines of one kind leaving or arriving at one concept fold when they number more than a quarter of the concepts in view and at least 10. Selecting a count tints the cards it stands for.
- **The cards stand in groups and families, with a band at the foot for concepts that have no line (D74, X261).** "Fit all" keeps the lines (D72). Selecting a concept lights its lines and fades the rest, and selecting a line opens a preview of the relationships behind it under its plain sentence (RT14 to RT17). A concept's line to itself shows as a button on its card (X258, X184).
- **A new read for agents and the CLI, `graph concept-integration`.** It gives the concept headers in view and each line with its routes, `routesLeftOut` and property count, from any instance. That holds whether or not the instance has the three relationship types. The Architect chose a graph-operations read over the Explorer alone (ADR Option A), so the CLI, MCP and hand-written tools get the same lines the picture draws.
- **The read is bounded (Amendment 1).** One budget of 1,000,000 steps per read is shared fairly, with a floor for every concept and every line. An answer lists at most 50,000 relationships.

## 2. Epics & stories rolled up

### Epic: `tapestry-explorer-concept-headers-only`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 the-picture-concept-headers-only | The picture, its words and controls, the read `graph concept-integration`, and the read's budget | Done | `reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`: rounds 1 to 4 CHANGES_REQUESTED, rounds 5 to 7 PASS |

Loom A11.35 is done, "verified, weakly", because the PR had no approval from a teammate other than the owner.

## 3. As-built inventory

Derived from `git diff d8e00a18d..96e4d6c02`: 41 files, 10,387 lines added, 81 removed.

- **User-facing:**
  - **Screens:** `ui/src/pages/explorer/HeadersPicture.jsx`, `HeadersCanvas.jsx` and `HeadersFitAll.jsx` are new.
    - `PicturePage.jsx`, `PictureCard.jsx`, `PictureFoot.jsx`, `GraphPicture.jsx` and `PreviewPanel.jsx` changed. `PreviewPanel.jsx` gained the line preview and "Open" for a selected concept (Amendment 2).
    - `explorer.css` gained 181 lines.
  - **Pure modules:** `src/lib/explorerHeadersPicture.js` (751 lines) does the folding, groups, families, lanes and target placement.
    - `src/lib/explorerWords.js` holds the new strings, verbatim from the words file by id (D75).
    - `src/lib/explorerAddress.js` records which picture is chosen in the Picture tab's address.
    - `ui/vite.config.js` gives the module its alias.
  - **Endpoint:** `GET /api/tapestry/graph/concept-integration` (`src/operations/catalog/graph/concept-integration.js`). The rule is `_integration.js`, a pure function with no requires. The catalog grows to 107 operations (`docs/GRAPH_OPERATIONS_CATALOG.md`, `docs/STACK.md`), and the CLI skill names it (`clients/cli/skill/SKILL.md`).
- **Domain:**
  - **No concept definition changed, and no firmware reinstall is needed.** The read matches `ConceptHeader|ListHeader`, as `graph picture`'s statement 1 does.
  - **Two helpers moved, with no change in behavior** (Decision 3). The concept-header statements and the kept-headers helper went from `picture.js` to `_conceptHeaders.js`. `readTapestryMembers` was split out in `_tapestry.js`. "Concepts with their supersets", `graph picture` and `describe-tapestry` keep their answers.
- **Data & contracts:**
  - The read's answer: `concepts`, plus `lines` of `{ type, from, to, routes, routesLeftOut, properties }`.
  - Nothing is written, published or read from a relay, and no event kind changes.
  - A test fixture of the owner's saved read of 2026-12-19, with made-up keys: `test/fixtures/concept-headers-only/owner-2026-12-19.json`.
- **Tests:** these suites are new:
  - `test/operations/graph/concept-integration.test.js`: CI1 to CI17j, 31 tests.
  - `test/tapestry-explorer-headers-picture-lib.test.js`: 11.
  - `test/tapestry-explorer-headers-picture.test.js`: 15.
  - In the loops sweep, SW45 was added and SW24 lists the new file.
  - The wiring suite and the registry changed.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | D63 leaves open whether the lines come from a new read or from the Explorer alone | A graph-operations read, `graph concept-integration`, that the picture calls | interpretation | Agents and hand-written tools can use it too; `graph picture` keeps its answer (ADR Option A, Decision 1) | The CLI and MCP get the three kinds of line, with their routes, on any instance | — |
| 2 | §5.7 and the brief count 92 concept headers on the owner's instance | 98 cards: 6 more are `ListHeader`-only copies of six tag concepts from the nostr import | constraint-discovered | The design round's read matched `ConceptHeader` alone; this read matches `ConceptHeader\|ListHeader`, as "Concepts with their supersets" already does. The owner kept them twice ("Keep them, 98"; at review round 1, "Still keep them") (story § Deviations; ADR § Measured) | Joined to nothing, the six push two counts past 5 left out. Word's "Not under word: graperank, ruling, web of trust" and concept header's "Every other concept here is an instance of concept header." no longer show on the owner's instance | Ledger row `2026-12-20-design-reads-use-operations-header-rule` |
| 3 | D63, "worked out when read", sets no limit on the read's work | One budget of 1,000,000 steps per read, shared fairly, with a floor for each concept and line. At most 50,000 relationships listed, and a line past its share lists fewer routes or none, with the rest in `routesLeftOut` | constraint-discovered | Anyone can publish sets (principle 2), and round 1's rule listed every simple route before capping them, so a 20-level lattice of 81 relationships took 44.8 s (review round 1, Blocking 1). Reviews 1 to 4 tightened the bound and its share (ADR Amendment 1, ratified at round 7's gate) | Not visible on the owner's graph or staging, where every line keeps every route. **The share's limit:** about 70 concepts added under one shared superset, placed over every owner superset directly and through one more set carrying a 9-set cluster that only leads back, can leave some owner lines with no route. The picture folds every one of those lines into counts, so only CLI and MCP readers see the loss | Ledger row `2026-12-20-concept-integration-grows-with-concepts` (paging, a cap or shared walks is the owner's question) |
| 4 | — | The walks up the class threads, and the gathering of each line's direct routes, stay outside the budget | constraint-discovered | Named and measured in Amendment 1 § "What stays unbounded". For example, a chain of 30,000 sets above each of the owner's 98 supersets takes 2.6 s and 407 MB and draws no line; 30,000 lines take 1.8 s to gather | None on today's graphs. A graph built to be slow can still make the read slow | The same ledger row |
| 5 | AC-5.4 took "Open" from every preview in this picture | A selected concept's preview has "Open". Lines, counts and own-line buttons have none, as the guide says | intentional-change | The story criterion had widened the guide's sentence. The owner answered "Yes, follow the guide" at review round 1 (Amendment 2) | A reader can open a concept's page from its preview | Ledger row `2026-12-20-story-criteria-quote-guide-scope` |
| 6 | Decision 6: every statement opens on a label | On staging, statements 5 and 6 open on the `ENUMERATES` relationship type; the planner chose it because enumerations are few | interpretation | ADR § Measured. The plan never reaches a set's members, so it keeps the rule's purpose | None. The whole read took 254 ms cold on staging, inside D60's 2 s with the layout's 53 ms | — |
| 7 | The clickable page's layout | 16 of the 244 lines take another lane in the same gutter, with 268 crossings against 272. A line that closes a loop is left out of placement; a target with nowhere to go sits mid-segment; the line stops 10 px back from the head's tip | interpretation | Story § Deviations (lane ties, loops, targets, the head) | Every size matches the reference. The differences are within its own gutters | — |

**Undocumented work:** none. Every file in the diff traces to the story, ADR Decisions 1 to 6, the amendments or a review round. Two files are bookkeeping that follow from them:
- `docs/STACK.md` holds the operation count.
- `test/registry.js` lists the three new suites.

## 5. Quality state at close

- **Test gate at close:** `npm test` was not run, because on this Mac it writes to the live agent-memory instance (ledger row `2026-11-14-harness-points-tests-at-agent-memory`). In its place:
  - **The full gate is CI's,** on the PR's final head `96e4d6c02`: run 50701294596, all 7 checks passed, the six stack-free parts and their summary.
  - **Every branch suite ran alone, locally,** through the safe wrapper on `96e4d6c02`, with curl and docker stubbed and every endpoint dead: 279 suites, 4,149 passed, 0 failed, no stub hit. The three suites that export only `run()` ran through it: 35, 28, and 6 with 1 skipped.
  - **Over the close's own tree,** after the book's flip and the epic's Done, the close gate is below.
  - **The UI builds from the merged tree.** The built CSS's braces balance at 4,190 each, with 145 `:is(`, as before the merge.
- **Close gate (step 10):** `20261221T010308Z-46621-eb90 [concept-headers-only-book-close] started 2026-12-21T01:03:08.244Z on 70989fa0+dirty — PASS, exit 0, 5311 passed, 0 failed, 20 skipped, 361/361 suites`.
  - It ran over the close's tree, after the book's flip and the epic's Done.
  - **It was a scoped gate, not the full one:** every `tapestry-explorer-*` suite, the harness-lint, harness-stats, ledger-row-ids and session-start suites, and all the operations suites.
  - It ran through the safe wrapper with curl and docker stubbed, every endpoint dead and HOME an empty folder, with no stub hit.
  - `bash scripts/harness-lint.sh` was clean (0 violations).
- **Deploy:** "Deploy to Staging" run 50703193724 succeeded. Staging's served API docs then listed `/api/tapestry/graph/concept-integration`, the only path added (72 against 71). Nobody has looked at the picture on staging in a browser.
- **Epic close-out (step 9), done in part.**
  - `tapestry-explorer-concept-headers-only` is flipped Done, as lint L2 requires of a Closed book.
  - **Its folders stay outside `done/`.** No suite holds their paths as constants. But three open ledger rows point into them (`2026-12-20-concept-integration-grows-with-concepts`, the owner's open question, and the two meta rows), and so do `docs/loom/A11.35.md` and the headers of three suites. The Explorer's earlier books left their Done epics in place too.
  - Disposition: §7 F6.
- **Known open issues:** none blocking. Review round 7 passed with no open finding.
- **Debt the ADR logged:**
  - The read's residual growth (§4 rows 3 and 4).
  - The layout is large and tested on the saved read's figures, so a graph shaped unlike the owner's may find cases those figures don't cover.
  - Whether `graph picture`'s downward walk answers within 2 s on staging is unmeasured.

## 6. Carry-forward register

- [ ] Paging the lines, capping the concepts in view, or sharing the walks, so that the read's limit and its unbounded walks stop growing with the graph: the owner's question (§4 #3, #4; ledger row `2026-12-20-concept-integration-grows-with-concepts`).
- [ ] Remove the 237 one-off SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR edges on david.tapestry.ninja: waits on the owner's yes (ledger row `2026-12-20-remove-oneoff-concept-integration-edges`).
- [ ] Whether firmware declares the three relationship types (ledger row `2026-12-20-integration-types-in-firmware`).
- [ ] The words for a line whose routes were not listed. The design guide has none, so a line with no route shows an empty preview (§4 #3; ADR Amendment 1; the ledger row above).
- [ ] The two count lines the six `ListHeader` copies hide on the owner's instance: keep, or decide whether `ListHeader`-only copies belong in this picture (§4 #2).
- [ ] Measure `graph picture`'s downward walk (its statement 3) on staging against D60's 2 s (ADR Consequences, Follow-ups).
- [ ] Check the picture by eye on staging (§5, Deploy).

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time:
- This book had 31 phase commits.
- Its one review file had seven rounds: four CHANGES_REQUESTED, then three PASS, each later PASS with non-blocking findings the owner had fixed before the PR.
- Story to review took 0 days, everything on 2026-12-19 and 2026-12-20.
- Across the harness: 513 reviews decided, a 1% final kick-back rate, a re-review churn of 4 stories.

This book's seven rounds sit well above that churn.

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | The design round's read counted concept headers by another rule than the operations' reads, so the story inherited 92 and the owner learned the difference only at the measure | Review round 1, Harness friction 1 | OPEN.md row `2026-12-20-design-reads-use-operations-header-rule` (meta). Ports to Direction mode: yes, any design read |
| F2 | A story criterion widened the binding guide, and no gate set it beside the guide's own sentence until review | Review round 1, Harness friction 2 | OPEN.md row `2026-12-20-story-criteria-quote-guide-scope` (meta). Ports: yes |
| F3 | A fix round's `impl:` commit rewrote an unratified amendment's sentence without saying so | Review round 2, Harness friction 1; round 3 found it had no ledger note | Recurrence note on OPEN.md row `2026-10-11-implementer-edited-accepted-adr` (meta). From round 3 on, ADR text came only through `adr:` commits |
| F4 | Three suites that export only `run()` print nothing and exit 0 when run alone with `node`. The wrapper's one-at-a-time sweep, this Mac's stand-in for `npm test`, counted them as passes through rounds 1 to 5 | Review round 5, Harness friction 1 | Recurrence note on OPEN.md row 310 (meta), commit `1629760b5` |
| F5 | Parallel stories collide on the loops sweep's next free number. This story's test went SW42, then SW44, then SW45, as two stories merged first; each collision surfaced as a merge conflict, the second after green CI | The merges `e6da05f1f` and `96e4d6c02` | Recurrence note on OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness` (meta), added at this close. Ports: yes |
| F6 | The epic's folders can't move to `done/` without leaving open ledger rows, the Loom spec and suite headers pointing at nothing, so step 9 is done in part again | This close, §5 | Recurrence note on OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` (meta), added at this close |
| F7 | Seven review rounds. Rounds 2 to 4 each found a new way to empty a line or slow the read, because each fix bounded what the last round measured. Rounds 5 to 7 found slips in the fix rounds' own new figures | Reviews 2 to 7 | Declined: no harness change. The reviewers did what the harness asks, re-deriving each figure, and each finding was real. An adversarial-input check of a read over publishable data belongs to the design (principle 2), which this ADR's Amendment 1 now records, rather than to a new gate |
| F8 | `npm test` cannot run on this Mac, so steps 10 of this workflow and the gate lines of reviews ran as scoped sweeps through the safe wrapper | This close, §5; every review round | Already OPEN as row `2026-11-14-harness-points-tests-at-agent-memory` (meta). Declined as a new row: no new fact |
