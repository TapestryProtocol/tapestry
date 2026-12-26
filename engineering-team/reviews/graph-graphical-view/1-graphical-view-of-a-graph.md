# Review: Story 1 — "Graphical View" on a graph's Picture tab

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-26
**Diff:** `git diff b25f742f1...HEAD` (head 280595d98; the implementation alone is `git show 280595d98`)

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **FAIL**, 26 of 835 suites:

  > 20261226T111210Z-53334-2623 [ggv-review] started 2026-12-26T11:12:10.748Z on 280595d9 — FAIL, exit 1, 15095 passed, 65 failed, 516 skipped, 835/835 suites

  The last suite, `tag-detail`, had waited on the local stack for over 45 minutes. The session that asked for this review ended that one process so that the run could close, and that is `tag-detail`'s failure. It holds only live tests against a stack that serves the main checkout, so it says nothing about this branch either way.

  The Mac hibernated from 05:36:50 to 08:53:57 local time, in the middle of this run.

  **None of the 26 failures counts against this diff.** Every suite that names a changed file passes, `graph-graphical-view-lib` (20) and `graph-graphical-view` (14) among them. Nothing outside `ui/` and the tests loads a changed file, so no server suite can feel the change.

  | Failing suites | Why they don't count |
  |---|---|
  | operations/graph/adopt, list-elements-lock-reasons, delete-concept | Rerun by themselves on this code, all three pass (run 20261226T170651Z-46793-e68e, PASS). The first two were running across the sleep. |
  | router-stream-limit-on-connect, failure-answers-walk, api-routes-firmware-locks, firmware-install-e2e, firmware-install-e2e-reinstall, firmware-install-e2e-restore | They fail on the code without this diff too (saved runs `base-quick` and `base-seven`). |
  | mcp-server-http | It fails without this diff too (117 passed, 4 failed). Here it ran across the sleep and failed 9. Not rerun: it takes two hours by itself. |
  | unified-tags-directory, llms-txt, event-tagging-read-api, information-for-agents | Live tests against the local stack, which runs the main checkout and not this branch. It took 7 to 13 s to serve a static text file. Rerun, all four pass, with their live tests skipped. |
  | site-trust-signals, deploy-safety-status, dictionary-concepts, trusted-dictionary, concept-count-canonical, profile-tags, return-the-four-on-every-read-surface, show-the-four-on-the-goal-screens-that-already-exist, capture-a-goal-and-see-it, store-the-four-when-a-goal-is-captured-or-updated, tl-publication-from-pins-publish | Live tests against the same stack. Their messages are timeouts, empty answers, or data its near-empty graph doesn't hold. Not rerun. In the implementing session's full run `graph-graphical-view-1d`, on the implementation shortly before its commit, nine of these passed and the other two skipped. |
  | tag-detail | Ended by hand, as above. It skipped in `graph-graphical-view-1d`. |

- [ ] `npm run test:playwright`: not run. The test plan has no spec for this view. I looked at the page itself instead (see "In a browser").
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

The story's check figures, recomputed from `test/fixtures/concept-headers-only/owner-2026-12-19.json` with a script of my own that uses neither the test files nor their helpers:

| | Story | Measured |
|---|---|---|
| "Subsumes" down and left | 27 of 27 | 27 |
| "Has as an instance" down and right | 8 of 9, not node type to word | 8, the same exception |
| "Provides values for" rightward | at least 42 of 48 | 42 |
| Vertical lines more down than sideways | at least 21 of 36 | 21 |
| Concepts overlapping | 0 | 0 |
| Strip at the bottom | 28 | 28, under everything else |
| Pairs of lines crossing | at most 33 | 25 |
| Lines behind a concept | at most 8 | 6 |
| Counts | word 61, concept header 91 | 61 and 91 |
| Triangles | three | three, all the right way round |

The saved graph meets every figure. The criteria also state rules for any graph, and two of those don't hold. That is what blocks.

- [ ] **AC-3 and AC-4: not met in general** (blocking 1).
- [ ] **AC-5: not met in general** (blocking 2).
- [x] AC-1, AC-2, AC-6, AC-7, AC-8, AC-9: met, by the tests and in a browser.
- [x] AC-10: the same arrangement each time. It took 0.3 to 0.5 s in Node and 0.5 s in Chromium from the answer to the cards, five openings each, at a load of about 13. At a load of 20 it took 2.6 to 4.3 s in Node. The messages match "Concept headers only".
- [x] No criterion is silently dropped, and no behavior is added that isn't in the story.

### In a browser

Chromium, on a build the implementing session made. I compared its sources with this head file by file, and they are the same. My own build didn't finish on this machine.

- Three choices in order. Back returns to "Concept headers only". One `concept-integration` read, and only GETs.
- Each kind hides and shows, the counts' lines draw and fold, and no card moves. A drag moves a card and selects nothing, and "Put back" restores every place. "Fit all" returns to the opening scale.
- A two-finger pinch at phone size zooms the drawing by the fingers' ratio and leaves the page's own zoom alone.
- Every name fits its card. The three kinds can be told apart in Light, in Dark and in gray. The buttons carry the right names and pressed states.
- WebKit draws the same places and the same lines.

## ADR adherence
- [x] Files changed match the implementation notes. The one extra file, `useIntegrationRead.js`, is in the story's `## Deviations`.
- [x] Layering respected: the module is plain CommonJS with no require, and the page does the reading.
- [x] No new dependencies. `ui/vite.config.js` gains one alias and one `commonjsOptions.include` entry, as the ADR lists.
- [x] The six logged deviations: each fits the ADR.
- [ ] Decision 3 has a line take the way that passes behind the fewest concepts. Three of 48 lines don't (non-blocking 1).

**Files that served other pictures before.** `groundOf` and `openingView` give the same answers when a layout has no `whole`. `linePoints` defaults to the old function, and folding does nothing where no edge has `folded`. `HeadersPicture.jsx` opens the same previews, now through three shared functions. Pinching is new for the concept and word views, as Decision 4 says. Their suites are unedited and pass.

**Tests.** The implementation commit touches no file under `test/`.

## Concept-graph integrity
- [x] No handle is built, and no assistant key appears in the diff.
- [x] No concept definition changes, so no firmware reinstall.
- [x] New code reads `graph concept-integration` alone.

## Things tests can't catch
- [x] No secrets, no debug logging, no commented-out code, no TODO.
- [x] Stale answers (read, not run): `useReadOne` drops an answer once its effect is cleaned up, and the picture is keyed by graph, so a change of graph starts it afresh.
- [x] The touch listeners are removed on cleanup (read, not run).
- [x] Odd input: no concept, one concept, no line, lines to itself, loops, unknown ends, unknown kinds, missing names, a doubled line, and a chain of 3,000. All end, with finite places.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
Not applicable: the book has no PRD. The new words and colors are in the ledger row `2026-12-25-a-graphs-graphical-view-awaits-design`.

## Findings

### Blocking

1. **`src/lib/explorerIntegrationGraph.js:269-274`: a triangle is drawn the wrong way round when one concept subsumes both A and B, and lines run against their direction where nothing conflicts (AC-4, AC-3).**
   `familyOf` puts everything a concept subsumes in one row, ordered by family size and then by name. It never looks at the lines between members of that row. By the time B's own family is built, A is already placed, so B can't put A at its upper left.
   - **The owner's own triangle.** Take a tapestry of word, dog, dog breed and irish setter, with the lines the saved graph gives them. Dog breed stands to the *right* of dog, "provides values for" runs right to left, and "has as an instance" runs down and left. Nothing conflicts: dog breed could stand left of dog, with both under word. Graph type and graph under word come out the same way.
   - **It happens every time.** With one concept that subsumes both A and B, the triangle is wrong in 24 of 24 orders of names. With one that subsumes only A or only B, it is wrong in none of 24.
   - **It isn't only triangles.** In a tapestry of word and the six bot team concepts, four "provides values for" lines run leftward with no conflict, ruling to workstream among them.
   - **Why the tests pass.** In the whole graph word's lines fold, so it never takes A and B into a row. No test puts an unfolded concept over a triangle. AC-1 covers tapestries, and in one word folds only from 10 lines up.
   - **Confirmed** by script for all of these, and in Chromium for the dogs tapestry.

   **Asked change:** make AC-4 hold when one concept subsumes both A and B, and order a row by the "provides values for" lines between its members wherever they don't conflict. Add a test for each. ADR Decision 2 point 2 doesn't say what happens here, so it needs a line too. In a scratch copy, I left A out of the upper concept's row so that B's family takes it. That put both triangles right and kept the saved graph's figures. It didn't mend the bot team lines, which need the ordering as well.

2. **`src/lib/explorerIntegrationGraph.js:665`: cards overlap in graphs smaller than the owner's (AC-5, "No two concepts overlap").**
   The search scores overlap, but the choice between its attempts doesn't. `cost` counts direction, crossings, lines behind a card and spread. So an attempt with one card over another can win, and overlap even helps it by taking less room.
   - **Made-up graphs, twelve of each size.** Of those with 40 concepts and 60 lines, 3 have overlapping cards. With 40 and 80 it is 6, and with 25 and 75 it is 4. In one, two cards overlap by 90 by 9 px.
   - **A clean attempt was usually there.** In 8 of the 9 cases I traced, the attempt taken had overlapping cards and another had none.
   - **The saved graph, grown.** With 30 more concepts at 1.5 lines each, 2 of 6 graphs overlap. With 60 more, all six do, by 5 to 17 pairs. There the search is also too short to clear them, since its steps fall with the square of the lines.
   - The ADR accepts "a less tidy picture" for much larger graphs, with 272 concepts as its example, and doesn't mention overlap. GGV-L17 is named "any graph at all: every concept has a place, none overlap", and its eight graphs happen to miss this.

   **Asked change:** rank attempts by overlap before anything else, and make sure the result has none even when every attempt has some, for example by moving families apart at the end. Extend GGV-L17 to these sizes. In a scratch copy, ranking alone left the saved graph as it is and gave this:

   | Concepts, lines | Overlapping of 12, now | Ranked by overlap first |
   |---|---|---|
   | 15, 45 | 2 | 1 |
   | 25, 75 | 4 | 0 |
   | 40, 60 | 3 | 0 |
   | 40, 80 | 6 | 0 |
   | 60, 90 | 3 | 0 |
   | 60, 120 | 11 | 9 |

**Checked again by the implementing session**, with a script of its own that shares nothing with the reviewer's. (1) With one concept over both A and B, the triangle is wrong in 24 of 24 orders of names, and in none when the upper concept is over A only, over B only, or absent. The dogs tapestry puts dog breed at x 231 and dog at x 121. (2) Cards overlap in 1 to 2 of 12 made-up graphs at each of 25 concepts with 75 lines, 40 with 60, 40 with 80 and 60 with 90, by up to 52 by 14 px. The graphs differ from the reviewer's, so the counts do too.

### Non-blocking

1. **`src/lib/explorerIntegrationGraph.js:186`**: `behind` tests the 25 points of a curve and not the pieces between them, so it misses a card that a long curve passes between two points. On the saved graph the module counts 2 lines behind a card where there are 6. The line from grok bot to physics note runs behind physics manuscript for 71 px. For three lines, a clear way was on the list and wasn't taken. The story's limit of 8 still holds. In scratch, testing the pieces gave 2 lines behind a card but 33 crossings, exactly the story's limit, so measure again if this changes.
2. **`src/lib/explorerIntegrationGraph.js:29`**: "The arrangement depends on the answer alone" is true only for one order of the answer's lines. Shuffled, the same graph is arranged differently, with up to 39 crossings. The server sorts them, so AC-10 holds. A sort here would make the module's own claim true.
3. **`ui/src/pages/explorer/ConceptGraphCanvas.jsx:61`**: pointing at a line shows its stored type, such as PROVIDES_VALUES_FOR, where the key says "provides values for". The shared drawing did this before, but here the two sit side by side.

### Harness friction
1. The gate keeps no note of the machine sleeping, so a suite that ran across the sleep shows a time of over three hours, and its time-limit failures look like the code's. Already OPEN.md row `2026-12-01-slept-gate-run-reads-as-fail`.
2. `tag-detail` sets no time limit on its requests after the first check (`test/tag-detail.test.js:45`), so a slow local stack can hold the whole gate open with one suite left. New OPEN.md row `2026-12-26-stuck-live-suite-holds-gate-open`.
3. The live suites run whenever the local stack answers at all. When it answers slowly they fail instead of skipping, and from a worktree they test another branch. The second half is already OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack`.

## Verdict
**CHANGES_REQUESTED**
