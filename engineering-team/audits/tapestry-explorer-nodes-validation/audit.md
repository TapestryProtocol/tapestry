# Build Audit: Tapestry Explorer, a validation column on the Nodes tab

**Book:** `engineering-team/audits/tapestry-explorer-nodes-validation/book.md`
**Date:** 2026-12-20
**Branch / commit range:** `060262ca2..f353180d4` on `feat/explorer-nodes-validation` (17 commits), plus this close. **Not merged:** at the close the branch is on this machine only, with no pull request. It merges cleanly into `origin/staging` at `2082b537a` (`git merge-tree`, 2026-12-20).
**Provenance:** Acceptance-frame
**Confidence:** medium

> The as-built record for the owner's ask of 2026-12-19: a column on the whole graph's Nodes tab saying whether each word passes its validation nodes, and a button that checks every word. One epic, one story, one ADR with two amendments, four review rounds.
>
> **Why medium and not high.** All four frame bullets are met in the code. The suites and four review rounds hold them, and the last round passed with 5,654 tests passed and 0 failed. Three things are still unverified:
> - Criterion 5's last sentence ("Each part this story adds shows its designed state in Light and in Dark") has not been checked by eye at any phase.
> - The check figures have not been confirmed on david.tapestry.ninja, because the code is not deployed anywhere yet.
> - "Check every word" has not been timed on staging (ADR Decision 8, after the merge).
>
> Row `2026-12-20-nodes-validation-close-awaits-staging` tracks all three.

## 1. What shipped

Everything below is from story `tapestry-explorer-validation` #1 (`stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`).

- **A fifth column on the Nodes tab, "Checked against its validation nodes".**
  - A word's cell holds one mark, its worst over every check its word page shows: Fails, then Could not be checked, then Passes.
  - A "Fails" cell gives the failing reason the word page would show first, then "and {n} more reasons" as a button that shows them all.
  - A node that is not a word, or a word with no check, has an empty cell. (Frame bullet 1.)
- **The page in view is checked on every visit, with nothing to press.**
  - The rows never wait for their marks. A cell reads "Checking…" until its mark arrives, and "No mark" only when its own request failed.
  - A failed page shows a strip with "Try again".
  - Leaving the tab drops every mark. (Frame bullet 2.)
- **A "Check every word" button.**
  - It checks every word in the graph in batches of 100, with at most three requests on their way, and the page in view goes first.
  - While it runs it shows "Checked {m} of {n}".
  - When it ends, four choices appear: "All {n}", "Passes {n}", "Fails {n}" and "Could not be checked {n}". There is also a sort on the column: "Fails first", or "Passes first".
  - The address carries the choice and the sort, and opening such an address starts the check by itself.
  - When the check fails, a strip says how many words have no mark, and its "Try again" checks only those words. (Frame bullet 3.)
- **The Explorer still only reads.**
  - Two new read operations, `graph list-words` and `graph check-nodes`, and one new input on `graph list-nodes`.
  - Nothing is written or stored, and no verdict is cached. (Frame bullet 4.)
- **Two reads that agents can use on their own:** every word's key a page at a time, and every JSON Schema check of up to 100 nodes. Both are in the catalog, the CLI skill's jobs table and the operation count.

## 2. Epics & stories rolled up

### Epic: `tapestry-explorer-validation`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 the-nodes-tab-checks-each-word | The marks column, the page in view's marks, "Check every word", its choices, sort and strips; `list-words`, `check-nodes`, `list-nodes`' `words` input | Done (2026-12-20) | `reviews/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md`: round 1 CHANGES_REQUESTED (1 blocking, 8 non-blocking), round 2 CHANGES_REQUESTED (R2-B1, R2-N1 to N4), round 3 PASS (R3-N1), round 4 PASS (R4-N1). Every finding fixed before the pull request, tests first. |

ADR: `decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md`, Option A.
- **Amendment 1** (Test Design): eight points the Tester's reading settled.
- **Amendment 2** (Implementation): the measure, and the reading that each request bound holds from the second request after a server start. The owner ratified it.

## 3. As-built inventory

Derived from `git diff 060262ca2..f353180d4`: 34 files, 7,982 lines added and 140 removed.

- **User-facing.** `/explorer/nodes`:
  - the marks column;
  - "Check every word" with its progress line;
  - the four mark choices in the table card's head;
  - the marks sort;
  - three strips: the page's marks (X36, X37, X33), the full check's (X36, VN3, X33), and a failed count read's (X35, X33).
  - Files: `ui/src/pages/explorer/NodesTable.jsx` (279 lines added, 23 removed), `useNodeMarks.js` (new, 207 lines), `MarkCell.jsx` (a `cell` prop), `ExplorerTable.jsx` (`ChoiceButton` exported, with an opt-in `pressable`), and `ui/vite.config.js` (the `@tapestry/explorerNodeMarks` alias).
- **Operations** (`src/operations/catalog/graph/`):
  - `list-words.js` (new): every word's tapestryKey, by cursor, from a point of view.
  - `check-nodes.js` (new): 1 to 100 keys, in at most six statements, each word checked as `check-node` checks it.
  - `list-nodes.js`: a `words` input. With `words=false` it leaves every word out. Its statements with `words` true or absent are unchanged.
  - `_nodeRows.js` (new): what the three share, including `threadDown()`, the class-thread pattern written once.
  - The built count is now 89 (graph 71) and the catalog plans 108: `docs/STACK.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`.
- **Pure logic** (`src/lib/`):
  - `explorerNodeMarks.js` (new): `nodeCell`, `markOfEntry`, `markCountsOf`, `markPage` and `stitchPage`.
  - `explorerNodes.js`: `SPEC` gains the marks' choices and sort, and `requestOf` takes `held` and `words`.
  - `explorerWords.js`: VN1 to VN3.
- **Domain.**
  - No concept, schema or firmware file changed, so no reinstall is needed.
  - It reads `json-schema`, `concept-header`, `superset`, `set`, `class-thread`, `word` and `relationship-type`, each under the instance's assistant key, resolved at runtime.
  - A word's validation nodes are the JSON Schema nodes joined to its concepts' headers by `IS_THE_JSON_SCHEMA_FOR`. The mark checks the Tapestry JSON the Tapestry LMDB holds (D59).
- **Data & contracts.**
  - Two new GET reads. Every Explorer read sends `pov=everyone`.
  - No event kind, no stored shape, no write route.
- **Tests.**
  - Four new suites: `list-words` (LW1 to LW11), `check-nodes` (CN1 to CN11), `tapestry-explorer-validation-lib` (VL1 to VL9) and `tapestry-explorer-validation` (NV1 to NV36).
  - One new fixture, `test/helpers/nodeMarksSeeds.js`.
  - Pins moved in seven earlier suites: `list-nodes` (LN29 to LN34 new), `loops-sweep`, `catalog-counts`, `tapestry-explorer-lib`, `-nodes-lib`, `-nodes` and `-wiring`. `test/registry.js` gained the two new browser-side suites; the operations runner picks up `list-words` and `check-nodes` by their files.

## 4. Deviations from intent

Harvested from the story's Open questions and Deviations, the ADR's Consequences and amendments, and the four review rounds. Then each was checked against the diff.

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Bullet 1: "each word shows whether it passes its validation nodes" | One mark per word: the worst over every check, across every concept that reaches it | interpretation | The Product Owner's call, accepted at Planning: as the Elements table does for two schemas (ADR tapestry-explorer-read/0007 Decision 6), so a word that fails anywhere never shows as passing | A word that passes its own concept but fails the concept word reads "Fails" | — |
| 2 | Bullet 1: "a node that is not a word shows nothing" | The same empty cell for a word with no check | interpretation | ADR Decision 6. It was "No mark" at implementation, and review round 1 (non-blocking 3) restored the empty cell | None today: no such word exists on the owner's instance | — |
| 3 | Bullet 3: "lets the reader list only the words that fail, or sort them first" | Four choices (All, Passes, Fails, Could not be checked) and a sort both ways | interpretation | The story, following the Elements table's B7, with B24 for the address | More than asked: the reader can also list the words that pass | — |
| 4 | Bullet 3: "gives counts of each mark" | Each mark count covers every word of the graph, whatever labels or filter are pressed. "All {n}" counts every node, with no labels | interpretation | The Product Owner's calls. The owner's ruling (Decision 4) reversed the Implementer's Deviation 3 at review round 1 (non-blocking 1) | "All" does not change when a label is pressed; the total line does | — |
| 5 | Bullet 3, on a graph too large to list (staging, about 3.9 million nodes) | The mark views list words, though the plain table there needs labels. "All" has no count but stays pressable | constraint-discovered | ADR Consequences; Deviation 2 (`pressable`) | Staging's Nodes tab can list its words by mark with no label pressed | §6 item 5 |
| 6 | The words file (binding at review) | Three new strings: VN1 "Checked against its validation nodes", VN2 "Check every word" and VN3 "The checks did not finish. {m} of {n} words have no mark." | added-beyond-scope | The story marked them *(new words)*, and the owner approved them at Planning. ADR Decision 7 sends them to the product team at this close | They read as approved but are not yet in the words file | §6 item 1 |
| 7 | X35 for a failed count read (asked at review round 1, non-blocking 7) | X35 also stands over X244 or X245, where no rows stand below it. Its sentence "The rows below are the last ones it read" doesn't fit there | constraint-discovered | Review round 2, R2-N3. The owner kept X35 for now and sent the case to the product team at this close | One sentence that is not true in that one state | §6 item 2 |
| 8 | ADR Decision 8: 25 keys and a `list-words` page within 300 ms | Each request bound holds from the second request after a server start. The first request after a start is recorded (871 ms and 735 ms), not bounded | interpretation | Amendment 2, ratified by the owner at the Implementation gate | The first check after a server restart is slower, once | — |
| 9 | Decision 8: "every mark of the 3,036 words within 4 s" | 2.5 s at the owner's size. At 20,000 words, 11 to 17 s, with no bound there | constraint-discovered | Amendment 2, "Growth": `list-words` walks the whole class thread again on each of its pages | Fine at the owner's size; slow past several thousand words | §6 item 4 |
| 10 | Bullet 3: "the button cannot be pressed again" while a check runs | `aria-disabled`, so it keeps focus and does not dim | interpretation | Review round 1 (non-blocking 5), for keyboard and screen-reader users. The design guide says nothing about the Button in this state (round 2, Noted) | A sighted reader sees no dimming, only "Checked {m} of {n}" beside the button | Row `2026-12-20-nodes-validation-close-awaits-staging` (Light and Dark) |
| 11 | Bullet 2: "no result is kept between visits" | Nothing is kept between visits. Within one visit, a page shown again may show marks already worked out | interpretation | The Product Owner's call (D57), accepted at Planning | A word changed during a visit shows its old mark until the next page or the next check (ADR Consequences) | — |

**Undocumented work:** none. Every file in the diff traces to a decision, an amendment, a logged deviation or the test plan. `explorer.css` was named "if needed" and is unchanged.

## 5. Quality state at close

- **Test gate at close:** `20261220T190640Z-29526-54cb [explorer-validation-book-close] started 2026-12-20T19:06:40.182Z on f353180d+dirty — PASS, exit 0, 5654 passed, 0 failed, 54 skipped, 368/368 suites`.
  - It ran over the final tree, after the flip and the epic's Done. **It was a scoped gate, not the full one:**
    - 101 of the registry's 486 suites, picked by the files this diff touches, plus all 267 operations suites;
    - through the safe gate wrapper, never a full `npm test`, because the local container is the agent-memory instance;
    - curl and docker stubbed, every endpoint dead, HOME an empty folder.
  - The full gate is CI's, on the pull request (TapestryProtocol/tapestry#527).
  - *Corrected after the close commit:* this line first said "with every registered suite".
  - `bash scripts/harness-lint.sh` was clean (0 violations).
  - The last review's run, `20261220T174340Z-65355-65fd` on `a79a8ea39`, gave the same count, and the UI built then. This close changes no code.
- **Epic close-out (step 9), done in part.**
  - `tapestry-explorer-validation` is flipped Done, as lint L2 requires of a Closed book.
  - **Its folders stay where they are, outside `done/`.** Four suites hold the story or ADR as path constants: `tapestry-explorer-validation.test.js:167`, `tapestry-explorer-validation-lib.test.js:62-63`, `tapestry-explorer-nodes.test.js:109` and `tapestry-explorer-lib.test.js:228`. The move would break all four, and a book close writes no test code.
  - The Explorer's first book (closed 2026-12-13) left its five Done epics in place the same way, without recording why.
  - Disposition: §7 F2.
- **Closed on the unmerged branch.**
  - The book closes before the pull request exists, so the code and its close reach `staging` in one merge. That follows `test-gate-speed` and `publish-switch`.
  - Row `2026-12-20-nodes-validation-close-awaits-staging` tracks the merge and the three checks after it.
  - Disposition: §7 F1.
- **Known open issues:** none blocking. The reviewer's notes that asked no change are carried in §6.
- **Debt the ADR logged:**
  - Words are ordered by name and label in two places, list-nodes' Cypher and `markPage`, held together by the CN11 pins. They can differ only on rare Unicode.
  - The stitched page depends on `list-nodes` leaving words out with the same test `list-words` uses to put them in. `_nodeRows.js` holds that test once.

## 6. Carry-forward register

- [ ] **The three new strings, VN1 to VN3, for the words file** (§4 #6; ADR Decision 7). The product team owns the words file.
- [ ] **Words for a failed count read where no rows stand** (X244 or X245): X35's second sentence does not fit (§4 #7; review R2-N3). The owner kept X35 for now.
- [ ] **A word made after the check, on screen, whose request fails, turns the whole check failed.** Its choices go and the view settles to "All". Read from the code and not probed. It predates round 1 and needs a word made during the visit (review round 3, Noted).
- [ ] **Growth past several thousand words** (§4 #9; ADR Amendment 2). The levers are `list-words` counting its total on the first page only, or a walk that reaches the cursor's key without the whole thread. A fifth exception to C1, a larger `list-words` page, is out of scope for a later ADR.
- [ ] **Staging's behaviour, confirmed live:** the mark views list words where the plain table needs labels, and "All" stands with no count (§4 #5). This will be seen at the staging timing.
- [ ] **Two tests the reviewer found missing** (review round 4, Noted). The code is right in both cases.
  - Nothing pins the large graph's "All" against a skeleton bar. NV24 could look for the bar as NV36's `allSeen` does.
  - Nothing pins "All" as pressable while it has no count.
- [ ] **The progress line "Checked {m} of {n}" has no live region**, like the Elements table's own (review round 1, Noted). Any fix is shared by both tables.
- [ ] **The Elements table could move onto `check-nodes`** (ADR Out of scope). `check-elements` and `useMarks` stay for now.
- [ ] **Validation nodes other than JSON Schemas** (JPG, PNG; the owner's validation vocabulary): the column shows them once they have edges (story Out of scope).

## 7. Process findings (harness)

`scripts/harness-stats.sh` at the retro (2026-12-20):
- Across the harness: 506 reviews decided, a final kick-back rate of 1%, and re-review churn of 4. There are 18 open books and 103 closed.
- This book: 15 phase commits on the epic, story to review on the same day (`0d`), and the book open for 1 day.
- Its own review history: two CHANGES_REQUESTED rounds, then two PASS rounds, and every review's "Harness friction" section reads "None".

The findings below come from the session itself.

| Finding | Source | Terminal state |
|---|---|---|
| **F1. A book closed on its unmerged feature branch again**, as L2 forces when the work is complete but not merged. This is the third time, after `test-gate-speed` and `publish-switch`. Ports to Direction mode: yes. | §5; workflow 6 step 9 | OPEN.md row `2026-12-03-book-close-before-merge-unwritten`, with a "Recurred 2026-12-20" note added. Cleanup row `2026-12-20-nodes-validation-close-awaits-staging` tracks the merge. |
| **F2. The epic's folders could not move under `done/`: four suites read its story or ADR by path.** Across the Explorer, seven suites hold such paths; this epic's five constants sit in four of them. The first Explorer book left its epics in place silently. Ports: yes. | §5; `git grep` of `test/` for `path.join(ROOT, 'engineering-team/(stories\|decisions)/tapestry-explorer` | OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths`, with a "Recurred 2026-12-20" note giving the four constants and the Explorer's count |
| **F3. After CHANGES_REQUESTED, the review gate's "Proceed?" names no next step.** At round 2's gate the answer was "Yes, enter Review", which can't be checked against the step that was actually next (back to Implementation). The session read it as "proceed with the fixes" and said so. Ports to Direction mode: no, since the Director answers by rubric, not by wording. | This session (round 2's gate) | New OPEN.md meta row `2026-12-20-review-gate-proceed-names-no-step` |
| **F4. Fixes to findings opened new gaps, each caught one round later.** Round 1 NB4's per-key fix left a path with "Checking…" forever (R2-B1). Round 1 NB1's no-labels count left "All" without its loading bar (R3-N1). A scripted insert into the test plan moved one of NV35's lines under NV36 (R4-N1). | Review rounds 2 to 4 | Declined: the harness worked as designed. Each round re-derives the last round's findings as fresh claims, and that is what caught all three before any pull request. No earlier check would have caught them without a cost the owner hasn't asked for. |
| **F5. Two Deviations went stale once review fixes reversed them** (R2-N4). The Implementer role's step 9 says to log deviations, not to mark one reversed. | Review round 2, R2-N4 | Declined: it happened once, and the reviewer's own check of the Deviations against the code caught it in time for this close. Revisit if it recurs. |
| **F6. The Light and Dark check by eye was asked at every review round and made at none.** The Reviewer agent has no browser. | Reviews' "Manual checks still open", rounds 1 to 4 | Declined as a harness change: the Reviewer's tool list leaves the browser out by design, and the check belongs to the session that drives one. Carried as a check owed before or at the merge in row `2026-12-20-nodes-validation-close-awaits-staging`. |
| **F7. The worktree guard refused compound commands that mixed `cd` with git.** | This session, at implementation | Declined: this is a limit of the Claude Code environment, not of this repo's harness. It is already in agent memory (`worktree-guard-limits`). |
