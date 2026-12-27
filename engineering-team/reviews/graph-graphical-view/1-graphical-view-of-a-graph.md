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

## Verdict (round 1)
**CHANGES_REQUESTED**

## Round 2

**Date:** 2026-12-26
**Diff:** `git diff 533b8ab66..HEAD` (head 339d97d09): the ADR's amendment (2a933e2ec), the tests (ce4cfd008), the implementation (339d97d09). The whole diff is `git diff b25f742f1...HEAD`.

### Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **FAIL**, 17 of 835 suites, none of them caused by this diff:

  > 20261226T213645Z-38107-ea97 [ggv-review-2] started 2026-12-26T21:36:45.833Z on 339d97d0 — FAIL, exit 1, 15035 passed, 47 failed, 631 skipped, 835/835 suites

  The machine didn't sleep during the run. For its first twenty minutes my own checks ran beside it, at a load of 20 to 30. Nothing outside `ui/` and the Explorer suites loads a changed file, so no server suite can feel the change.

  | Failing suites | Why they don't count |
  |---|---|
  | operations/graph/list-misfits-whole-graph, operations/graph/delete-concept-agent-through-cli, operations/all-pages-agent-through-cli | Stopped by their time limits on the loaded machine. All three pass when rerun: `20261226T234458Z-23834-f1fd [ggv-review-2-rerun1]`, PASS, 4/4 suites. |
  | assistant-taggings-publish | One live test, stopped by its time limit. It passes in that same rerun. |
  | unified-tag-index, unified-tags-directory, event-less-create-set, site-trust-signals, llms-txt, information-for-agents, relay-scan-bounds | Only live tests fail, against the local stack, which runs the main checkout. With no stack to reach they skip and the rest passes: `20261226T234509Z-23960-4c61 [ggv-review-2-rerun2]`, PASS, 8/8 suites. |
  | router-stream-limit-on-connect, failure-answers-walk, firmware-install-e2e, firmware-install-e2e-reinstall, firmware-install-e2e-restore | They fail on the code without this diff too, with the same counts (saved runs `base-quick` and `base-seven`). |
  | mcp-server-http | One of 121 fails: GATE5, "node read failed". It passed on the code without this diff, so I ran it by itself on this head, and it passes. |

- [x] The 102 Explorer suites, run first and by themselves: `20261226T213924Z-38915-e183 [ggv-review-2-explorer]`, **PASS**, 1607 passed, 0 failed, 102/102 suites. The full run agrees.
- [ ] `npm run test:playwright`: not run. The test plan has no spec for this view. See "In a browser".
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations, before this review was written. It now asks for `**Status:** Done` in the story, which goes in with this review's commit.

### What became of round 1's findings

My own generators and checker, which share nothing with the test files or the implementing session's scripts.

| Round 1 | Now |
|---|---|
| Blocking 1: triangles the wrong way round, lines against their direction for no reason | **Fixed.** With one concept over both A and B, the triangle was wrong in 24 of 24 orders of names and is now wrong in none. The two triangles and the bot team under word are right, in Node and in Chromium. |
| Blocking 2: cards overlap | **Fixed.** At round 1's six sizes, 12 graphs of each: the old code overlaps in 10 of 72, the new in none. |
| Non-blocking 1: lines behind a card judged on points | **Fixed.** Every line now takes a way that passes behind the fewest cards, with 3 px to spare. On the saved graph 5 lines pass behind one, where 7 did by the same count. |
| Non-blocking 2: the order of the lines matters | **Fixed.** 12 shuffles of three graphs change no place and no route. |
| Non-blocking 3: a line shows its stored type | **Fixed.** Pointing at a line says the key's words, in Chromium too. A concept's and a word's views still say the type. |

**The two guarantees hold.** Over 1,505 graphs I found no line that runs against its direction without closing a loop with lines that follow theirs, and no two overlapping cards. They were tapestries cut from the saved graph, the saved graph with up to 49 concepts added and up to 11 dropped, and made-up graphs. They have up to 159 concepts, several busy ones, separate groups, loops, lines both ways, pairs joined by two or three kinds, long names and deep chains. The same checker finds both faults in the old code. Reading `settle` gives the same answer: a line is left out only when lines already taken lead back to it, each card moves only after everything it must stand beyond, and it only ever moves right or down.

**Triangles.** 520 tapestries cut around the owner's two triangles hold 636 triangles. All have A left of B and every C between and below them. The Cs leave their row only where one stands over another.

### Spec adherence

| The saved graph | Story | Measured |
|---|---|---|
| "Subsumes" down and left | 27 of 27 | 27 |
| "Has as an instance" down and right | 8 of 9, not node type to word | 8, the same exception |
| "Provides values for" rightward | at least 42 of 48 | 42 |
| Vertical lines more down than sideways | at least 21 of 36 | 21 |
| Concepts overlapping | 0 | 0 |
| Strip at the bottom | 28 | 28 |
| Pairs of lines crossing | at most 33 | 25 |
| Lines behind a concept | at most 8 | 5 |
| Counts | word 61, concept header 91 | 61 and 91 |
| Time to work out | at most 1 s | 0.23 to 0.29 s in Chromium from the answer to the cards, five openings; 0.2 to 0.5 s in Node; load above 20 |

All 92 concepts stand where round 1 saw them, and 6 of 84 lines run another way.

**In a browser.** Chromium, on the build in `fix/dist2`. Its sources match the head, and in eight openings every card stood where the head's module puts it in Node. One read, only GETs, no page errors. Hiding each kind and drawing the counts' lines move nothing, a drag moves a card and selects nothing, "Put back" restores every place, and Enter selects. I looked at the whole graph, five tapestries and a made-up graph of 40 concepts, one of them in Dark.

- [x] AC-1 to AC-10 met. Nothing round 1 passed has been lost.

### ADR adherence

- [x] The code does what the amended points say, and changes only the files they name.
- [x] The amendment's table is right. The implementing session's script, run again on the old code, gives 98 of 320, 101 of 108, 12 of 428 and 87 of 120.
- [ ] Four of its other statements are off (non-blocking 1).

### Tests

- [x] No earlier test was changed or removed: the two test files gain 149 lines and lose none, and the implementation commit touches nothing under `test/`.
- [x] On the old module L18 to L23 fail and the other 20 pass. On the old canvas U15 fails. The check in U14 guards the other views: it fails if they say anything but the type.
- [ ] Taking out one part of the fix at a time, the tests catch the loss of the overlap step, the second settling, the sort, the whole-curve count and the strip's new height. They don't catch the loss of point 2's rules (non-blocking 2).

### The other two views

`words.line` is the only change to the shared canvas, and neither the concept's page nor the word's sets it, so their lines still say their type. Their four suites are unedited and pass. I didn't open them in a browser: the stand-in server has no data for them.

### House rules and concept graph

- [x] No handle, no assistant key, no new package or tooling, no concept definition, no firmware reinstall. No secret, debug code or TODO.

### Findings

#### Blocking

None.

#### Non-blocking

1. **The amended ADR says four things that aren't so** (`engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md`).
   - **Line 123:** choosing a way round takes lines behind a concept "from 8 to 0 to 2". On the saved graph it is 5, and GGV-L23 allows 5. The trial's "0 to 2", here and in the table on line 65, was counted on points alone, which the sentence before says is no longer the way.
   - **Line 165:** "The rules of point 2 mend most of them". With settling switched off, 55 of the 120 still have such a line, against 87 before. It is true of the lines: 313 before, 59 after.
   - **Line 101:** the best attempt is the one "with the fewest lines against their direction, then" the fewest crossings. The code adds weights up (5000, 200 and 400), so 26 crossings outweigh a line. In 3 of 42 groups of made-up graphs, the attempt taken had one or two more lines against than another. On the saved graph it makes no difference.
   - **Line 176:** "AC-10's second is nearly spent". It takes a quarter of a second to half a second.

   **Asked change:** correct the four.
2. **`test/graph-graphical-view-lib.test.js:374-404`: no test notices if point 2's two rules are lost.** Without the row's order, or without leaving A to B's family, all 26 tests still pass, because settling puts the directions right afterwards. The picture is worse, though. Without the row's order, the four under graph type and graph pile up in one column in a tapestry of those six with word and concept header. Without the other rule, A stands 125 px above B in L18's own case "B two steps down". **Asked change:** in L18, check that the four stand in one row in that tapestry, and that A stands level with B in that case.
3. **`src/lib/explorerIntegrationGraph.js:408-409`: a C can leave its row with nothing forcing it.** Take breed and m with c1, c2 and c3, where c2 also has o as an instance and another concept, a, subsumes o. Then c2 stands 125 px below c1 and c3. When a is called z, all three stand in one row. The family built first takes c2, as the ADR says ("the first by the read's name order takes it"), and it was so in round 1. I don't count it against AC-4: the directions hold, the story's own third triangle has Cs that stand with other families, and it happened in none of the 344 rows I cut from the saved graph. **Asked change:** none now. Say so in the ADR's Consequences, or keep a ledger row.
4. **`src/lib/explorerIntegrationGraph.js:285`: a line can run backward because of a line that isn't shown.** Folded lines that already follow are kept before drawn ones that don't. In 5 of 150 tapestries cut from the saved graph, "word subsumes concept header" runs upward because of the folded "concept header has word as an instance". It is a real loop, so AC-3 allows it, and the ADR says folded lines are taken. But the reader sees no reason for it until the count is selected. **Asked change:** none now. Look at it if the owner asks why.
5. **`src/lib/explorerIntegrationGraph.js:219`**: a way that clears a card by less than 3 px counts as passing behind it. So two of the saved graph's five lines run 84 and 99 px behind a card while another way just clears it: person to physics manuscript, and project to harness reference file. The limit is 8, so it is within the story.

### Harness friction

1. Time limits of 100 s in the `operations/` suites fail when the machine is loaded, and the record doesn't say it was. This time my own checks were part of the load. Already OPEN.md row `2026-12-04-co-tenant-gate-load-fails-suites`.
2. A live suite that reaches a slow or near-empty local stack fails instead of skipping. Already OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack`.

Nothing new to file.

## Verdict
**PASS**
