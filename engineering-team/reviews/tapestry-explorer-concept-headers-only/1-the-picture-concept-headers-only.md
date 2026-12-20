# Review: Story 1 — The picture "Concept headers only"

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff baa6d8262...HEAD` (commit 11d43428e), on branch `A11.35-concept-headers-only`; staging at 10a739e1d
**Story:** `engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md`
**Test plan:** `engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.test-plan.md`

Round 1. Two independent reviewers, fresh agents that had not written the code, each audited half the diff: the server read (`graph concept-integration`, its helpers, docs and suites), and the Explorer's layout, words, screens and CSS. The Reviewer re-ran every finding below before taking it, against the code, the guides or a probe.

## Quality gates (run by reviewer, not trusted)

- [x] **`npm test`: not run, by rule.** On this Mac the whole gate writes to the live agent-memory instance, so it is never run here. In its place, each suite the change could reach ran alone through the safe wrapper (curl and docker stubbed first on PATH, a dead config), with `grep -c safebin:` 0 on every log, **on a trial merge of this branch with staging** (merge-tree clean; commit-tree 33a2073 written to the scratchpad, on no branch). 267 suites ran there: every `test/tapestry-explorer-*` suite (79), every suite in `test/operations/` and `test/operations/graph/`, and the OpenAPI, external CLI, gate-side-by-side and stack-free suites. 264 passed clean. The other 3 failed only on a check that reads the git history, which the merge's file copy has none of (FV20, XB2, GB36), and each passes in the branch's checkout (32/32, 3/3, 51/51). In all, 3,947 tests passed, 0 failed and 3 were skipped (live stack only) CI runs the whole gate on the pull request.
- [x] _Playwright: not applicable._
- [x] **The UI builds** (`vite build`) from the trial merge. `explorer.css` has 737 opening and 737 closing braces, and the built CSS has the same 145 nested `:is(` rules as staging's own build, so the merge nested nothing.
- [x] **Counts after the merge:** staging added no operation since the branch began (its only catalog change is `lifecycle/_edits.js`, a helper), so 107 planned, 88 built and 43 graph reads stand.
- [x] `bash scripts/harness-lint.sh`: 0 violations.
- [x] _Lint, typecheck: not configured._

## Spec adherence
- [x] Every acceptance criterion has a test, and every test passes.
- [ ] **No criterion conflicts with a binding guide.** AC-5.4 takes "Open" away from every preview in this picture; the design guide takes it away from a line's, a count's and an own-line button's only (blocking finding 2).
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] Files changed match the ADR's implementation notes.
- [x] Layering: the read reaches Neo4j through `graph.read` only; the rule and the layout are pure modules with no requires.
- [x] No new dependencies.
- [ ] **Decision 2's route cap bounds the answer, not the work** (blocking finding 1).
- [ ] **Decision 4's `tabOrder`** is exported but used by neither the screens nor the suites (non-blocking finding 9).
- [ ] **The "Measured" section misstates what the six copies change** (blocking finding 3).

## Concept-graph integrity
- [x] No concept handle is built; nothing is written; no stored SUBSUMES, HAS_INSTANCE or PROVIDES_VALUES_FOR is read.
- [x] Firmware reinstall: not needed, as the ADR says.
- [x] No assistant pubkey or other 64-hex literal in the added source, fixture or helper; no Cypher alias spelled `set`.

## Things tests can't catch
- [x] No secrets, no `console.log`, no commented-out code, no TODO in the diff.
- [ ] **Work on a graph anyone can publish** (blocking finding 1).
- [x] Security: the read takes two inputs, `pov` and an optional tapestryKey checked against `KEY_PATTERN`, and passes both as parameters.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
- [x] Words: X248–X268, RT14–RT17 and L26–L30 match the words file verbatim, with the shared ids, slots, plural and singular forms (checked by the layout reviewer, every form rendered by script).
- [x] Every CSS rule sits under `.explorer`, takes tokens only and has no transition or animation.
- [ ] **The legend's dotted and dashed samples** read alike (non-blocking finding 4).
- [ ] **Two previews carry a kind caption** B14 doesn't give them (non-blocking finding 5).

## Findings

### Blocking

1. **`src/operations/catalog/graph/_integration.js:76-92` (`walkUp`), with `addRoute` at `:60-69` and the cap at `:126-137`: the read lists every route before it caps them.** `walkUp` follows every simple path up the class thread, and `addRoute` stores each one with its text key. Only after all are sorted does the cap keep 25 and count the rest. On a lattice the number of routes doubles with each level, so the work does too, while `integrationLines` holds the control panel's one thread. Decision 2 says "The cap keeps a graph whose sets form a lattice from multiplying routes". The answer is bounded, but the work is not. Reproduced: k "diamonds" in a row between A's superset and B's (two sets per level that join again below), with `integrationLines` alone:

   | Levels | Relationships | Routes | Time |
   |---|---|---|---|
   | 12 | 49 | 4,096 | 68 ms |
   | 14 | 57 | 16,384 | 321 ms |
   | 16 | 65 | 65,536 | 1,656 ms |
   | 20 | 81 | 1,048,576 | 44.8 s (the server reviewer's run) |

   Every answer is correct: 25 routes kept, the rest counted. But the Explorer reads `pov=everyone`, so trust drops nothing, and anyone may publish such sets (principle 2). No graph today is near this: the owner's has at most two routes a line, and staging measured 254 ms. CI6's lattice is one level of 30 parallel sets, which is linear. **Asked change:** bound the work. Whether a line exists needs no route list: it is a walk up that stops at the first superset of a concept in view. The routes it shows need only the 25 shortest, which a search by length can stop at. `routesLeftOut` as an exact count of every route is then the open part: in a graph without loops it is a sum over the walk's graph, and with loops a count of simple paths has no cheap exact answer. That choice is the Architect's, as an amendment to Decision 2, which the owner ratifies at the next gate. Add a suite case with a deep lattice (20 levels) that answers within a stated bound.

2. **`ui/src/pages/explorer/PreviewPanel.jsx:97` and `:253`: a selected concept's preview has no "Open", where the binding guide keeps it.** `HEADERS_KINDS` includes `headers-concept`, so the `else if` at `:253` gives it no "Open". The story's AC-5.4 and ADR Decision 5 ask for that ("Every preview in this picture has 'Close' and no 'Open'"). The design guide, which the story names binding at review, says otherwise. Its Preview panel entry (`tapestry-explorer-design-guide.md:1253`) says that in this picture "the preview of a line, of a count and of an own-line button also has 'Close' and no 'Open'", and B14's row (`:1497`) makes a selected concept's preview "the same as a concept", whose preview carries "Open" (`:1477`). The clickable page draws "Open" (AN4) on it too (`ConceptHeadersOnly.html`, `panel()`). Since a card's name is a toggle, as built the reader can't open the selected concept's page from this picture at all. **Asked change:** the owner's reading. If he follows the guide (recommended), `headers-concept` gets "Open" (AN4), and AC-5.4 and Decision 5 say "a line, a count and an own-line button", with a screens case asserting it. Either way the code change is one line.

3. **The record of the 98 cards misstates what the six copies change** (ADR "Measured", the line "which grows by one row"; story Deviations, the line on 98 cards). The six ListHeader-only copies draw no line, so on the owner's instance two counts now leave out more than five concepts, and a count that leaves out more than five shows no names. Checked on the owner's own answer of 2026-12-20 through `foldHubs` and `countWords`:
   - word's SUBSUMES count leaves out 9 where the saved read left out 3, so "Not under word: graperank, ruling, web of trust" no longer shows;
   - concept header's HAS_INSTANCE count leaves out 6 where it left out none, so "Every other concept here is an instance of concept header." no longer shows.

   The box's +56 px is the band's +120 less the two lines' 64, not "one row". The owner kept the copies without hearing this. **Asked change:** put this to the owner. Whatever he decides, the ADR's "Measured" section and the story's Deviations line must say what changes on the cards.

### Non-blocking

1. **`concept-integration.js:138` and the catalog row (`docs/GRAPH_OPERATIONS_CATALOG.md:68`) overstate where the statements start.** Both say every query opens on concept headers or supersets. With `tapestry`, `readTapestryMembers` first finds the tapestry by `tapestryKey` and its entries by `uuid` (index seeks on `TapestryNode`, `_tapestry.js:162-167`). The trust test seeks `NostrUser` by `pubkey`, and on staging statements 5 and 6 plan from the ENUMERATES type. Optional: say the walks start there and go only up, and the tapestry's own lookups go by key.
2. **Test gap: `kept` and `leftOut` inside a tapestry from the owner's point of view.** CI3 reads only `pov=everyone` and never asserts a tapestry's `leftOut`, so the story's Deviation on it (`concept-integration.js:174`) has no test. Optional: a CI3 case from the owner's point of view with an untrusted listed header.
3. **Test gap: HAS_INSTANCE's "one route clear is enough"** is tested across two holding sets, not for one holding set with two routes up, one blocked. The walk is shared with SUBSUMES, which CI2 covers, so the risk is low.
4. **`ui/src/pages/explorer/explorer.css:1358` and `PictureFoot.jsx:18-24`: the legend's dotted and dashed samples have round ends.** The new samples inherit `stroke-linecap: round` from `.explorer-picture-legend-sample`. At 2 px, "2 4" draws about 4 on and 2 off, and "6 6" about 8 on and 4 off, so both read as dashes. The canvas (`explorer.css:3765`) and the clickable page's samples use butt ends, which keep dotted and dashed apart, as D70 relies on. Optional, but small: butt ends on the three samples.
5. **`PreviewPanel.jsx:63-68`: a line's preview and X258's carry K20, "Relationship · a typed link from one node to another".** These lines are worked out, never stored (D63), and B14 gives these previews no kind word. The count's preview has none, and X184's keeps X177[3], so the four are uneven. Optional: no kind caption on `headers-line` and `headers-self-instance`, as on `headers-count`.
6. **`src/lib/explorerHeadersPicture.js:686-708` (`routeRows`) for X258: every step of a route becomes a row.** B14 (`:1500`) gives X258's preview "each HAS_ELEMENT that makes the line … (RT4)". A concept that is its own instance through a set would also list IS_A_SUPERSET_OF rows. It doesn't arise on the saved read, where concept header's route is one HAS_ELEMENT. Optional: keep only the HAS_ELEMENT steps there.
7. **`PreviewPanel.jsx:201-210` and `:291`: X265's block waits on a read it doesn't need.** While the concept's own read loads, or after it fails, "Its lines in this picture" doesn't show, though it comes from the picture's own answer. B34 asks that a failure of one part leave the rest readable. Optional: render the block whatever the concept read's state.
8. **Unused fields.** `HeadersPicture.jsx:120-121` passes `link` on each item and `links: true` to `own-properties`, and `PreviewPanel.jsx:496-511` reads neither (it links every row). Optional: drop them, or honor `link: false` for a schema row.
9. **`tabOrder` is exported** (`explorerHeadersPicture.js:624`, named in Decision 4) **but used by neither the screens nor the suites.** Tab order follows the DOM, and it is right. Optional: assert in the screens suite that the DOM's order matches `tabOrder`, or drop it with a one-line amendment.
10. **Test gaps in the screens suite:** no case renders the arriving counts (X253, X256, X257) or the plural forms of RT16 and X184. The layout reviewer rendered each by script, and all come out verbatim. The 640 px box and the wheel zooming only with focus are not asserted for this picture; they reuse the first picture's class and code.

### Harness friction
1. **The design round's read counted concept headers by another rule than the Explorer's reads.** Its `reads.mjs` matched `ConceptHeader` alone, while `graph picture`, `list-concepts` and this read match `ConceptHeader|ListHeader`. The story inherited the figure 92, and the difference reached the owner only at the measure, without its effect on two counts. Ledger row `2026-12-20-design-reads-use-operations-header-rule`.
2. **A story criterion widened the binding guide.** AC-5.4 took "Open" from every preview in this picture where the guide took it from three kinds. The ADR repeated it, the tests encoded it, and no gate set it beside the guide's own sentence until review. Ledger row `2026-12-20-story-criteria-quote-guide-scope`.

## Verdict
**CHANGES_REQUESTED**

The read gives the right answers and the picture matches its words and guides, apart from the findings above. Blocking 1 needs an amendment to Decision 2 by the Architect, then a bounded walk and a deep-lattice case. Blocking 2 and 3 need the owner's word, then small changes and corrected records. The owner has review findings fixed before the pull request, so the non-blocking ones go back with them.

## Round 2

**Reviewer:** Claude (acting as Reviewer), from two fresh reviews, of the route walk and of the screens, each re-deriving the fixes on its own
**Date:** 2026-12-20
**Diff:** `git diff 5f2bd65be..5d5d1a933`, three commits: the ADR's Amendments 1 and 2 and the corrected records (`876bd9bd8`), the failing tests (`dfa3a2871`) and the fixes (`5d5d1a933`). Read against the whole story diff from `baa6d8262`. The trial merge with staging (`99e51ac15`) merged with no conflict.

### Quality gates (run by reviewer, not trusted)

- **Each suite alone, through the safe wrapper**, with no hit on the stubbed curl or docker in any log:
  - Server: concept-integration 9 passed, loops-sweep 42, catalog-counts 15, no-task-ids-in-operation-texts 3, help-matches-answers 24.
  - Screens: all 78 `test/tapestry-explorer-*` suites, 1,010 tests, 0 failed, on the branch. On the trial merge, all 79, with staging's top-bar suite as the extra one, 1,018 tests.
- **The Implementer's sweep of the trial merge:** 267 suites. Three fail there, FV20, XB2 and GB36, because those tests read git history and the trial merge has none. All three pass in the branch checkout.
- **The tests prove something:**
  - On `dfa3a2871`, the tests without the fixes: CI9, HP4, HP9 to HP12, HL8 and HL9 fail, each for the reason it names. CI8, HP7's `tabOrder` check and HP13 to HP15 pass there, as gaps the test plan marks.
  - The code was broken eight ways on a scratch copy, one at a time. Each break failed exactly the test that covers it.
- **The UI builds from the trial merge.** Its CSS has 4,189 `{` and 4,189 `}`, and 145 `:is(` as staging's has. The butt rule is in it.
- **A differential test of round 1's rule against the new one**, written by the reviewer: 9,000 random inputs, the JSON answers compared exactly.
  - With no loop, every answer matched, 1,229 of them on lines with more than 25 routes, up to 1,040.
  - With a loop, 25 differed. With the step budget removed, 24 of those matched; the 25th was not rerun. So the budget causes every difference checked.
  - Where the budget changes an answer, every line is still there, every route is a valid simple route in order, and `routesLeftOut` is whole and never above the true count.

### What round 1 asked, checked again

| Round 1 item | Result | How it was checked |
|---|---|---|
| **Blocking 1**: the route walk's work | **Partly fixed.** The exponential listing is gone and the answers are right, but the work is bounded for each start, and the starts are not. See new Blocking 1. | The differential test above; the probes under new Blocking 1. CI9 fails on round 1's rule, taking over 15 s, and has about 40 times headroom on its 1 s bounds: 1 ms, and 23 ms with a loop. |
| **Blocking 2**: "Open" on a selected concept | **Fixed.** `PreviewPanel.jsx:250` gives `headers-concept` the concept's own link, named "Open {name}" (AN4), built as the first picture's concept preview builds it. A line, a count, X184 and X258 have none. The first picture's previews are unchanged. | HP4; the eight-way break; the guide's Preview panel entry and B14. |
| **Blocking 3**: the record of the 98 cards | **Accurate.** | Re-derived from `tmp/a11-35-measure/owner/runs.json` with the branch's own code: 98 cards, the six copies with no line, word's count leaving out 9 (was 3) and concept header's 6 (was 0), so both lines of names go. The box is 5,304 by 3,912: the band's seventh row adds 120 px, and concept header's card and word's card below it each lose 32 px, so +120 − 64 = +56. |
| **Non-blocking 1**: where the statements start | **Fixed** in the description and the catalog row. One copy of the old sentence is left in a comment; see new Non-blocking 5. | Read against `_tapestry.js:162-167` and the staging profile. |
| **Non-blocking 2 and 3**: CI3's gaps | **Tested.** CI8 covers a tapestry's `leftOut` from the owner's point of view, and one holding set with a clear route and a blocked one. | CI8, read and run. |
| **Non-blocking 4 to 9** | **Fixed and tested.** These cover the legend's square ends (on this picture's samples only), the kind captions, X265's block in every read state (one Close, no second block), `routeRows` on a line to itself, the unused fields and `tabOrder` against the DOM. | HP7, HP9 to HP12, HL8, HL9; the eight-way break. |
| **Non-blocking 10**: the screens' gaps | **Tested.** HP13 to HP15 cover the arriving counts, the plurals, the 640 px box and the wheel. | Read and run. |

### Findings

#### Blocking

1. **The work is bounded for each start, not for the read** (`src/operations/catalog/graph/_integration.js:205`, one listing budget per walk; `:306-323`, one walk per holding set; `:282-291`, every route a walk found is kept until the read returns; `:258-269` with `:161`, a self-loop counts as a loop. ADR Amendment 1, "a budget of 10,000 steps per start").
   - **How it happens.** A HAS_INSTANCE line starts one walk at each node that holds a header. Where the nodes above a start hold a loop, each walk spends its own 10,000 steps, and keeps every route it found, about 3 MB a walk. A single self-loop is enough to start this mode, though no simple route can use one.
   - **Failure scenario.** Someone publishes a 20-level lattice of sets under T's superset, and one back edge or self-loop in it (principle 2: anyone may). They then publish N sets under the lattice's bottom, each holding B's header. The Explorer reads from everyone's point of view.
   - **Measured** (the reviewer's probes, and rerun at this review with the same 1.7 s):

     | Holders | No loop | One back edge | One self-loop |
     |---|---|---|---|
     | 100 | 41 ms, 88 MB | 1.7 s, 546 MB | 1.7 s, 542 MB |
     | 1,000 | 464 ms | 18.4 s, 2.8 GB | |
     | 2,000 | | out of memory under a 2 GB heap, and the process aborts | |

   - **The self-loop also changes the answer.** At 14 levels `routesLeftOut` drops from 16,359 to 2,471, with different routes kept. Round 1's rule ignores a self-loop.
   - **Asked change.** The Architect amends Amendment 1, before the owner ratifies it, so that one bound covers the whole read. For example:
     - one listing budget, shared by every start;
     - from each listing, keep at most 25 routes for each far end, plus a count;
     - drop an IS_A_SUPERSET_OF whose two ends are one node.

     Add CI cases with many holding sets above a back edge, and above a self-loop, each within a stated bound.
2. **The answer's size has no bound** (found at this review while confirming Blocking 1; it holds in round 1's rule too). A line keeps up to 25 routes, and every line lists them in full, step by step.
   - **Failure scenario.** Someone publishes 50 concepts whose supersets sit above one chain of 400 sets, and 50 concepts whose supersets sit under it: 499 relationships.
   - **Measured.** The read draws 2,500 lines, each with one route of 401 steps: 1,002,500 steps. The rule's answer serialises to 180 MB, in 634 ms.
   - **Asked change.** Bound the steps the answer lists in the same budget as the work. Past it, a line keeps the routes it got, perhaps none, and `routesLeftOut` counts the rest. Say so in the description and the ADR.
   - **What stays unbounded.** The number of lines itself, at most three for each ordered pair of concepts in view, stays as Decision 1 has it. That is a separate question for the owner (paging, or a cap on lines). It belongs in a ledger row, not in this fix.

#### Non-blocking

1. **Polynomial costs that the fix for Blocking 1 should take in** (`_integration.js:192`, `:277-280`, `:341`).
   - Each search entry copies the route so far, so a route of length L costs about L²/2. A chain of 3,000 sets with 1,000 holders takes 18 s and 1.55 GB.
   - A line gathers up to 25 routes from every start before its cut to 25. 10,000 holders over a 20-level lattice take 5.0 s and 1.6 GB.
   - Fix: let each entry point to its parent entry rather than copy, and cut a line to 25 as routes arrive.
2. **In loop mode, the routes shown depend on the order of statement 4's rows** (`:204`, `:224`, `via` at `:129-132`). The reviewer shuffled `upEdges` 30 times over a 12-level and a 16-level lattice, each with one back edge, and got 24 and 29 different answers: different routes, the same count. Neo4j promises no order. Fix: sort each node's parents by key once, when they are built.
3. **The answer can't show that a count is partial.** One line answered 1 route and `routesLeftOut` 0 where 972 routes exist. The cap at 2^53 − 1 is not described either. Fix: describe both in the read's description and the ADR. No consumer reads `routesLeftOut` today: the Explorer shows routes only.
4. **ADR Amendment 1 describes a different search from the one the code runs** (around line 213), though its claims hold for the code. The amendment's text should match the code once it is revised.
5. **`concept-integration.js:9`, the header comment, still has the sentence round 1's Non-blocking 1 named.**
6. **CI9 doesn't check two of Amendment 1's promises:** that every far end keeps its shortest route, and many starts in loop mode. The CI cases asked in Blocking 1 can cover both.
7. **X258's preview can repeat a row** (`src/lib/explorerHeadersPicture.js:694-700`). Two routes that reach the same holding set give the same HAS_ELEMENT row twice, with one link name and target. The reviewer reproduced it with `integrationLines` on a small diamond. No saved run has this shape. Fix: drop repeated rows on a line to itself, and add an HL9 case.
8. **The test plan's coverage row for HP4** (`1-the-picture-concept-headers-only.test-plan.md:93`) still says "Close" and no "Open". The section added at round 1 records the change.
9. **The ADR's Measured section says the six copies "change two counts"** (line 178). That reads as if 61 and 91 change. What changes is how many each leaves out, as the next sentences say.

#### Harness friction

1. **Commit `5d5d1a933` rewrote a sentence of Amendment 1**, its `routesLeftOut` sentence on the loop case. The new sentence is right; the Architect's contradicted itself. But neither the commit message nor the story's Deviations says the Implementer changed the ADR. And the owner ratifies that text at this round's gate. A fix to an unratified amendment's wording should go through the Architect, or be named in the commit.

### Verdict
**CHANGES_REQUESTED**

Round 1's items are fixed, apart from Blocking 1, and the new rule's answers are right. Two blocking items remain, both about bounds. The work is bounded for each start, but the read can start any number of walks. The answer's size grows with the lines times their routes' length. Both need Amendment 1 revised by the Architect, then failing cases and the fix. Non-blocking 1 to 9 are small, and most fold into the same fix.

## Round 3

**Reviewer:** Claude (acting as Reviewer), from one fresh review of the route walk and the screens' one change, which re-derived everything from the artifacts; its main finding was then reproduced at this review
**Date:** 2026-12-20
**Diff:** `git diff d03ac3c90..01cc4a954`, four commits: Amendment 1 revised and a new ledger row (`29d591949`), the failing tests (`cd6eed745`), two points the Tester asked (`b34a19de0`) and the fix (`01cc4a954`). The trial merge with staging (`5adca7ab8`, staging at `30dd7bea9`) merged with no conflict.

### Quality gates (run by reviewer, not trusted)

- **Each suite alone, through the safe wrapper**, with no hit on the stubbed curl or docker in any log: concept-integration 16 passed, headers-picture-lib 11, headers-picture 15, loops-sweep 42, catalog-counts 15, no-task-ids-in-operation-texts 3, help-matches-answers 24. harness-lint clean.
- **The Implementer's gates:** all 80 `test/tapestry-explorer-*` and dictionary suites on the branch. The trial merge: 264 of 267 suites pass. The three that fail, FV20, XB2 and GB36, read git history, which the trial merge lacks; all three pass on the branch. The UI builds from the branch and from the trial merge. Its CSS has 4,189 `{` and 4,189 `}`, and 145 `:is(` as staging's has.
- **The tests prove something.**
  - On round 2's code, CI10a to CI10d, CI12 and HL9b fail, each for its stated reason. CI11 and CI13 pass there, as the test plan's gaps.
  - Of 20 mutations of the new rule, 13 fail a test. Seven do not; see Non-blocking 2.
- **A differential against round 1's rule** (`8c4baa8ba`, which listed every route), written by the reviewer: 46,000 random graphs, 368,208 lines, 15,064 of them with more than 25 routes. The generator covers:
  - shared supersets;
  - a superset of B above another of B's;
  - loops through stops;
  - headers inside the class threads, and a header holding itself;
  - holding sets that are stops;
  - routes through one holding set to another;
  - `scope` subsets.

  102 answers differed. In each, a loop's listing had run out. Every one stayed within the amendment's allowances: the same lines, routes a prefix of round 1's, and totals never above round 1's.
- **Determinism:** 52,000 comparisons of shuffled rows, duplicated rows and added or removed self-loops, 0 differences. 92 of them had a partial listing.

### What round 2 asked, checked again

| Round 2 item | Result | How it was checked |
|---|---|---|
| **Blocking 1**: the bound was per start | **Fixed as asked.** There is one walk for each concept and kind, self-loops are dropped, and one budget covers the read. The amendment's table holds on the shipped code: 3, 6, 9, 7, 34 and 12 ms, and 1,521 ms for the residual. But the shared budget brings new Blocking 1. | Probes; CI10a, CI10b |
| **Blocking 2**: the answer's size | **Fixed.** At most 50,000 relationships are listed; the most in any probe was 47,481. | CI12; probes; a mutation that lifts the cap fails CI12 |
| **Non-blocking 1**: polynomial costs | **Fixed.** A chain of 3,000 sets with 1,000 holders takes 12 ms (was 18 s); 10,000 holders take 34 ms. | Probes |
| **Non-blocking 2**: row order | **Fixed.** | CI10d; the determinism runs |
| **Non-blocking 3**: a partial count, the cap | **Described**, as asked. One gap remains; see Non-blocking 3. | Direct runs |
| **Non-blocking 4**: the amendment against the code | **Fixed.** Each bullet matches the code. | Read line by line |
| **Non-blocking 5, 8, 9** | **Fixed.** | Read |
| **Non-blocking 6** | **Fixed** through CI10a and CI11. The amendment retires the promise that every far end keeps its shortest route; a line keeps its first 25 overall, as round 1's rule did. | Read and run |
| **Non-blocking 7**: a repeated row | **Fixed.** `routeRows` drops repeats only on a line to itself, as B14 has it. | HL9b; two mutations fail it |
| **Harness friction 1** | **Not repeated.** This round's ADR text came only through `adr:` commits. Round 2 filed no ledger note for it; this review adds one (below). | `git show --stat` |

### Findings

#### Blocking

1. **One line can spend the whole read's budget, and every line served after it then lists no route** (`src/operations/catalog/graph/_integration.js:371`, one budget for the read; `:259` and `:392`, a line searches while any budget is left; only the count's listing has a limit per line, `:394`; lines are served by their to-concept's place, `:413`).
   - **How it happens.** A line with fewer than 25 routes keeps searching for the rest. Over a looped region whose every way down leads back through a node already on the route, each partial route is a dead end, and the search walks them all until the budget is gone.
   - **Failure scenario, on the owner's own read.** The reviewer rebuilt the input from the saved read; its 244 lines match exactly. Someone publishes two concept headers whose names sort first, X and Y, with Y's superset above a set P above X's superset. Under P they add 9 sets, each a child and a parent of P and of every other: 92 relationships. All 244 of the owner's lines are still drawn, and none keeps a route. Every "Behind this line" (X268), X258 and X184 preview is empty. Reproduced at this review on the shipped code (21 ms). Smaller shapes do the same:
     - a 13-level lattice under P whose last join leads back to P (55 relationships);
     - 10 concepts above and 10 under one looped lattice (101 relationships), through the count's listing instead.

     Round 1's and round 2's rules keep every route on these inputs.
   - **Why it blocks.** Amendment 1 (`0001-…md:217`) and the ledger row present a spent budget as a matter of answer size and of the concepts in view. The owner ratifies that text at this gate, and it doesn't say that a few dozen relationships can empty every line. Principle 2 lets anyone publish them, and the Explorer reads from everyone's point of view.
   - **Asked change.** The Architect makes the budget fair, or states this plainly in Amendment 1 and the row. A fixed limit for each line is not enough: the reviewer's sketch with 20,000 steps a line cleared the first two shapes, but not 100 lines served first. Add a CI case: a line over a dead-end looped region, served first, answers within a stated bound, and a line served after it keeps its route.
2. **"What stays unbounded" understates what drives the walks** (`0001-…md:219`, its last two sentences; `ledger/2026-12-20-concept-integration-grows-with-concepts.md`). Text only: the residual itself is acceptable as a ledger row.
   - **Measured.** With no new concept, one chain of 30,000 sets above each of the owner's 98 supersets takes 2,559 ms and 407 MB, and draws no line. A chain of 100,000 takes 13,652 ms and 679 MB.
   - **The text.** The amendment says the walks don't grow "with the sets anyone adds above or under one concept". The row's choices, paging the lines or capping the concepts in view, don't touch this case. Only its last sentence, sharing the walks, does.
   - **Asked change.** State the cost as the concepts in view times the sets above their starts, give these figures, and name sharing the walks, in the rule and in statement 4, as the fix for this case.

#### Non-blocking

1. **Three texts claim more than holds.** "One budget bounds the read's work" (`concept-integration.js:141`; the catalog row, `docs/GRAPH_OPERATIONS_CATALOG.md:68`) and "The work and the answer are bounded" (`_integration.js:26`). The walks are outside the budget.
2. **Seven mutations pass every test.** Each changes answers on random graphs:
   - the loop listing no longer counts a start on a loop: 147 of 3,000 answers;
   - B's header is no longer barred: 160;
   - a route no longer passes through one holding set to another: 305, though the amendment promises this route in words;
   - a start's sum doesn't pass on to the nodes above it: 4;
   - no cap at 2^53 − 1;
   - the search ignores the budget: a 20-level dead-end lattice then takes 4,900 ms against 21 ms, so round 1's failure would come back unseen;
   - the one-step routes of a holding stop go after the search's: 109.

   A few hand-made cases, or a small differential against CI11's full listing of simple routes, would cover them.
3. **Past the budget, more is empty than the record says, and one answer is wrong.**
   - X258's preview then shows only its title. X184's shows an empty list under a button that still reads "· {n} properties".
   - A line in loop mode can answer `routes: []` with `routesLeftOut: 0`. A line exists only because it has a route, so its count of routes not listed can't be 0 while none is listed.
   - The ledger row names only X268.
4. **Records in the amendment.**
   - "Matched exactly on 25,500 random graphs" was the prototype's run. Record the shipped code's instead.
   - "Round 2's rule gave 25" disagrees with the test plan's "23 answers". Each was a different run of different shapes; say which.
   - "Every route is one step: 244 and 106" holds for the whole graphs, not for every tapestry. The owner's firmware tapestry has 95 steps on 93 lines.

#### Harness friction

1. **Round 2's Harness friction 1 had no ledger note.** It repeats the open meta row `2026-10-11-implementer-edited-accepted-adr`; this review adds a note there.

### Verdict
**CHANGES_REQUESTED**

The code does what round 2 asked. Within its budget its answers are round 1's, it is deterministic, and the time, memory and answer-size bounds hold. But the one budget is served first come, first served. A few dozen relationships published by anyone, under concepts whose names sort first, take the routes from every line served after them, the owner's own included. Amendment 1 doesn't say so, and the owner ratifies it at this gate. Blocking 1 needs a design choice and a test; Blocking 2 and Non-blocking 1, 3 and 4 are text; Non-blocking 2 is tests.

## Round 4

**Reviewer:** Claude (acting as Reviewer), from one fresh review that re-derived everything from the artifacts. Its two main findings were reproduced at this review.
**Date:** 2026-12-20
**Diff:** `git diff 531d859e0..76905c6f7`, three commits: Amendment 1 revised at round 3 and its ledger row (`b121805aa`), the failing tests (`2e7c0ed59`) and the fix (`76905c6f7`). The trial merge with staging (`904d25e52`, staging at `2082b537a`) merged with no conflict.

### Quality gates (run by reviewer, not trusted)

- **Each suite alone, through the safe wrapper**, with no hit on the stubbed curl or docker in any log: concept-integration 21 passed, headers-picture-lib 11, headers-picture 15, loops-sweep 42, catalog-counts 15, no-task-ids-in-operation-texts 3, help-matches-answers 24. harness-lint clean.
- **The Implementer's gates:**
  - all 80 `test/tapestry-explorer-*` and dictionary suites on the branch;
  - the trial merge: 264 of 267 suites pass. The three that fail, FV20, XB2 and GB36, read git history, which the trial merge lacks; all three pass on the branch.
  - The UI builds from the trial merge, with 4,189 `{` and 4,189 `}` in its CSS and 145 `:is(` as staging's has.
- **A differential against round 1's rule** (`8c4baa8ba`), on round 3's generator: 13,000 random graphs. 0 routes differed and 0 answers fell outside the amendment's allowances. The 250 answers that differed each had a loop listing that ran out of steps. Under budget pressure every line is still there in order, its routes a prefix of round 1's, and its count exact, or between 1 and the true total when it keeps no route.
- **Benign graphs.** The owner's whole graph, its 7 tapestries and staging's 5 reads, each rebuilt as the rule's input, give the same answers under round 1's, round 3's and this rule. So do 700 synthetic graphs the owner's size (98 concepts, about 265 lines, routes of up to 11 steps), using at most 28,492 steps.
- **Determinism:** 36,000 variants (shuffled rows; duplicated upEdges, arrivals and enumerations; added self-loops) gave 0 differences, budget-bound answers included.
- **The floors hold as stated.** An instrumented copy checked about 47,000 parts over four budget-bound shapes. No concept or line got less than its floor, and the budget never went below 0.
- **The amendment's table** re-measured on this code is within run-to-run variation. The answer never listed more than 45,388 relationships.

### What round 3 asked, checked again

| Round 3 item | Result | How it was checked |
|---|---|---|
| **Blocking 1**: one line could spend the whole budget | **Fixed for round 3's shapes.** The floors hold. But a structure about 4× round 3's empties the owner's lines again (new Blocking 2), and most of the share logic is untested (new Blocking 1). | CI14 passes; removing the concept floors fails it; probes |
| **Blocking 2**: what drives the walks | **Fixed** for the walks: the concepts in scope times the sets above their starts, with figures, and sharing the walks named as the fix. The record is still incomplete; see new Blocking 3. | Re-ran: a 30,000-set chain took 3.1 s and 410 MB here, and a 100,000-set chain 19 s and 599 MB. Round 3's code takes 3.1 s here too, so the gap from the amendment's 2.5 s is this machine. |
| **Non-blocking 1**: texts claimed more than holds | **Fixed for the walks.** The texts now say "though not the walks", but they are still too broad; see new Blocking 3. | Read |
| **Non-blocking 2**: seven changes failed no test | **Fixed.** Each of the seven now fails a test (CI16a, CI16b, CI16c, CI14). | Mutation run |
| **Non-blocking 3**: an empty line answered `routesLeftOut` 0 | **Fixed.** Removing the "at least 1" fails CI15. The empty X268, X258 and X184 previews are now recorded, and they match `PreviewPanel.jsx:443-480`. | Mutant; code read |
| **Non-blocking 4**: records in the amendment | **Mostly fixed.** The firmware tapestry's 95 relationships on 93 lines check out against `runs.json`. The "338 of 10,000" figure needs its generator's settings; see Non-blocking 3. | Rebuilt the recorded answers |
| **Harness friction 1** | **Fixed.** Round 3 added the ledger note, and this round's ADR text came only through the `adr:` commit. | `git show --stat` |

### Findings

#### Blocking

1. **The tests don't pin most of the share logic** (`test/operations/graph/concept-integration.test.js:1229`; CI14 is the only fairness case). Each change below to `src/operations/catalog/graph/_integration.js` passes all 21 tests, and each changes the answer or the time:

   | Change | What it does |
   |---|---|
   | No line floors (`:490`) | One attacker concept with a 9-set dead-end cluster above one owner concept (95 relationships) leaves both owner lines into that concept with no route. This is round 3's Blocking 1 inside one concept. |
   | No charge cap (`:117`) | Changes which owner lines go empty under budget pressure |
   | No shortest-route check (`:410`), or one priced at one step | Changes answers |
   | No "spends nothing more" gate (`:417`) | Changes answers |
   | Direct routes neither charged nor checked (`:403-404`) | 3,000 concepts sharing a superset that enumerates 30 properties list 75,000 relationships, past the 50,000 bound |
   | No mid-expansion stop (`:303`) | 3.8× the time on a 10,000-set fan-out |
   | Serving order reversed | Changes answers, though the amendment specifies the order |

   **Asked change.** Add tests that fail on each change: one attacker line over a cluster above one owner concept; the 50,000 bound over direct routes; a budget-bound case whose shares can be worked out by hand, for the charge cap, the shortest-route check and the loop gate; a fan-out case with a time bound; the serving order pinned, or dropped from the text.
2. **Amendment 1 says what can still empty a line, but not how little it takes** (`0001-…md:222`; the ledger row). The owner ratifies this text at this gate.
   - **How.** A line's floor is about 1,000,000 ÷ (4 × the concepts in scope × the lines into its concept). One superset placed above all of the owner's supersets gives each new concept a line into every owner concept. Both factors then grow together, so the floor falls with the square of the concepts added.
   - **Measured on the owner's saved read**, from everyone's point of view, with attacker concepts named to sort first, sharing one superset that sits over a set H above every owner superset:
     - the reviewer's runs: 70 attacker concepts (345 relationships) left 86 owner lines with no route; 100 (375) left 100; 150 (425) left 200; 200 (475) left 150, among them all 55 PROVIDES_VALUES_FOR lines; 500 with no loop at all (685) left 162;
     - reproduced at this review with its own figures: 100 attacker concepts and a 9-set cluster on H (382 relationships) left 9 owner lines with no route, and 300 with no loop (692) left 18.

     Each read took under 100 ms. The attack also draws about 92 lines for each attacker concept (9,200 at 100), so it shows in the picture. In the Explorer the visible loss is in the PROVIDES_VALUES_FOR previews; CLI and MCP readers lose every route.
   - **The text.** "When many concepts are in view … when many lines run to its concept" gives no figure, and 70 is fewer than the owner's own 98 concepts. The ledger row's "no line can take what another is owed" is true of the floors, but round 3's outcome comes back at about 4× round 3's structure.
   - **Asked change.** The Architect either changes the share, for example by serving every line's shortest route before any line's further routes, or states the mechanism and these figures plainly in Amendment 1 and the row, with Non-blocking 1 folded in.
3. **Each line's direct routes are built outside the budget, while five texts say the budget covers the work past the walks.**
   - **Where.** `_integration.js:398` sorts every direct route of a line before its part is asked, and `:476-479` builds one route, and one property entry, for each ENUMERATES row, for every concept that shares the enumerating superset.
   - **Measured.** K concepts sharing one superset that enumerates R of B's properties make K × R routes outside the budget:
     - K = R = 1,000 (about 3,000 relationships): 0.7 s, 220 MB;
     - K = R = 2,000: 3.0 to 3.6 s, 630 MB (reproduced at this review);
     - K = R = 3,000 (about 9,000 relationships): 9.5 s and 1.17 GB.
   - **Not new.** Round 3's code took 3.7 s and round 1's 12.8 s at 2,000; earlier rounds missed it. It costs an attacker less than the walks' residual.
   - **The texts:** `_integration.js:26`; `concept-integration.js:141`; `docs/GRAPH_OPERATIONS_CATALOG.md:68`; the ADR at `:217`, `:224` (whose "What stays unbounded" lists only the walks and the lines) and `:153`; the ledger row, line 9.
   - **Asked change.** Bound it, for example by building each superset's enumerations into B once, keeping the first 25 by selection rather than a full sort, or charging this work to the line's part. If not, name it in each of those texts, with figures, as round 3 asked for the walks.

#### Non-blocking

1. **The shortest-route check prices listing, not searching** (`_integration.js:410` against `:291-304`). The search first adds the other branches under each set it passes. With 8,000 attacker concepts, 7,999 of 8,000 lines had 61 steps, enough to list their 2-step route (40), and kept none. The residual list should name this cause.
2. **Floors kept for later concepts are never handed back** (`:488`). With 1,500 concepts sharing a superset that enumerates 30 properties, demand is 750,000 steps, under the budget. This code lists 25,025 relationships, where round 1's and round 3's list 37,500. The wording is accurate, but the owner may want one sentence on it, or a closing pass that spends what is left.
3. **Records** (`0001-…md:242`). "338 of 10,000 differed" needs its generator's settings to reproduce: the reviewer got 46 in 10,000 with up to 11 nodes, and 102 in 1,500 with up to 14. Name the settings.
4. **`clients/cli/skill/SKILL.md:183`** says the rest is "counted in routesLeftOut", without "may be a lower bound" or "a line may list none".
5. **Test plan `:344`** (M14). Round 3's version of that change, the loop condition at `:273`, now passes, because three other stops back it up. Say so in the plan.

#### Not checked

- Statement 4's growth in Neo4j, and fresh owner and staging measures: they need a live stack, the owner's yes, or both.
- The Explorer rendering lines with no route: the code was read, and the UI suites pass.

### Verdict
**CHANGES_REQUESTED**

The code does what the amendment says. Within each line's part its answers are round 1's, it is deterministic, and the floors hold as stated. But the tests pin only part of the share logic, so its main safeguards could be lost unseen. About 100 concept headers and a few hundred relationships empty some of the owner's lines, and the amendment the owner ratifies at this gate gives no such figure. And one kind of work, a line's direct routes, lies outside a budget that five texts say covers it. Blocking 1 is tests. Blocking 2 needs a design choice, then text. Blocking 3 is a fix or a disclosure.

## Round 5

**Reviewer:** Claude (acting as Reviewer), from a fresh review that re-derived everything from the artifacts, round 4's own wording included where the amendment took it over
**Date:** 2026-12-20
**Diff:** `git diff ce988982f..e6da05f1f`, four commits on the branch: Amendment 1 revised at round 4 and its ledger row (`c8b3ccf0b`), the failing tests (`5917cbd01`), the fix (`5583b7aef`), and a merge of staging at `57dbb69c2` (`e6da05f1f`) with six conflicts resolved. The whole story's diff is `git diff 57dbb69c2...HEAD`. Staging has since moved to `e6c7fc49e`, whose three new commits are another epic's story and ADR; a trial merge with it (`git merge-tree`) is clean.

### Quality gates (run by reviewer, not trusted)

- **`npm test`: not run, by rule.** On this Mac the whole gate writes to the live agent-memory instance, so there is no `npm run gate:status` record to quote. CI runs the whole gate on the pull request.
- **Each suite alone, through the safe wrapper, on HEAD (`e6da05f1f`)**, with no hit on the stubbed curl or docker in any log. That is 277 suites: every `test/tapestry-explorer-*` suite (81), every suite in `test/operations/` (35) and `test/operations/graph/` (153), and the dictionary, OpenAPI, external CLI, gate-side-by-side, stack-free and llms-txt suites. All exit 0. The 274 that print their counts: 4,134 passed, 0 failed, 16 skipped (llms-txt's, live stack only). Among them: concept-integration 30, loops-sweep 44, catalog-counts 15, headers-picture-lib 11, headers-picture 15, wiring 11, picture 5, help-matches-answers 24, no-task-ids-in-operation-texts 3, external-cli 69, openapi-coverage 13. The other 3 export `run()` and have no runner of their own (Harness friction 1). Run through `run()` under the same wrapper: dictionary-edit-concept 35 passed, dictionary-wired-create 28 passed, stack-free-npm-test 6 passed and 1 skipped (G2, live stack only), 0 failed.
- **`test/mcp-server.test.js`** in a scratch copy with `clients/mcp`'s modules linked: 52 passed, 0 failed.
- **The UI builds** (`vite build`) from a scratch copy of HEAD, and from one of staging for comparison. HEAD's built CSS has 4,189 `{` and 4,189 `}` and 145 `:is(`, as staging's has, so the merge nested nothing. `explorer.css` has 738 of each.
- **The shipped `_integration.js` is the Tester's r5 prototype byte for byte** (`cmp`), as the test plan says it would be.
- **The tests prove something.** I changed the shipped rule 24 ways on a scratch copy, one at a time, and ran the suite on each:
  - Each of round 4's seven changes fails a test, spelled nine ways in all (both versions of the shortest-route check and both serving orders). They are caught by CI17a to CI17e and CI17g between them, and by CI17f and CI17h when direct routes are neither charged nor checked.
  - The 15 new changes aim at the gathering of direct routes and the floors: floors off by one, the line floor taken from the read's budget, 19 steps a relationship, holders capped at 24, the count of kept direct routes only, properties counted over routes or with schemas, overlaps counted twice, no self-line filter, a search that lists unchecked. 12 fail a test. Two give the same answer by construction (below). One gives a wrong answer and passes every test: Non-blocking 2.
- **A differential against round 1's rule**, on the generators and settings the amendment now names (`tmp/a11-35-measure/rule-checks/`):
  - `fuzz.js`, seeds 1 to 5: 15,000 graphs, 5,522 with a loop, 0 differences.
  - `fuzz3ab.js`, 2,000 graphs a seed, up to 13 nodes: 70, 68, 68, 60 and 72 differences, 338 in all. Each is only a loop's `routesLeftOut` after its listing ran out: 0 routes differ, and 0 fall outside the amendment's allowances.

  Both match the amendment.
- **Determinism**, round 4's script on the shipped rule: 8,000 cases with 8 variants each (shuffled rows and supersets, duplicated rows, added self-loops), 0 differences. Thirty shuffles of the looped lattice give one answer.
- `bash scripts/harness-lint.sh`: clean, before the commit and after it.

### What round 4 asked, checked again

| Round 4 item | Result | How it was checked |
|---|---|---|
| **Blocking 1**: the tests didn't pin most of the share | **Fixed.** Each of the seven changes now fails a test, most of them a case whose shares are worked out by hand on a small budget. | The mutation run above. I re-worked CI17b's, CI17c's, CI17d's and CI17e's figures from the amendment's formulas, and they hold. |
| **Blocking 2**: how little leaves a line with no route | **Stated, and the figures hold**, as the owner chose ("State it plainly"). Amendment 1, the ledger row and Consequences give the line floor's formula and why it falls with the square of the concepts added. They also give the check that prices listing rather than searching, the floors that pass on but never back, and what the Explorer then shows. Re-run on the shipped code, every figure reproduces: 60 added concepts leave all 244 owner lines; 70 leave 86, 100 leave 100, 150 leave 200, and 200 leave 150, all 55 PROVIDES_VALUES_FOR among them. 300 and 500 with no cluster leave 77 and 162. Each on its own superset, 100 leave 9 and 300 leave 18. Every read takes at most 102 ms, and at 100 the added concepts draw 9,200 lines. Two points of wording, on the shape and on what the Explorer shows, are Non-blocking 1. | `fair.js` on the shipped rule. The 8,000-concept figure has no script on record; `fair.js`'s `soak` shape at 8,000 gives it: 8,093 concepts, a floor of 61, 7,999 of 8,000 lines with no route. |
| **Blocking 3**: direct routes built outside the budget | **Fixed.** B's holders, and each superset's ENUMERATES into B, are put in order once. A line takes its first 25 and counts the rest. Its properties are the union over its supersets, worked out once for each distinct set of supersets for each B. What is left of the gathering is named as outside the budget, with figures, in all five texts round 4 listed: the rule's header, the description, catalog row 68, the ADR (`:153`, `:218`, `:236`) and the ledger row. | Read against the code. Re-measured here: 2,000 and 3,000 concepts over 2,000 and 3,000 properties take 31 and 60 ms (round 4's code: 4.4 s and 627 MB). 300 × 300 holders take 175 ms. 30,000 lines take 1.25 s, or 0.51 s with HAS_ELEMENT. 4,950 pairs take 0.46 s and 416 MB, and 44,850 pairs 3.6 s and 916 MB. Every time is at or under the amendment's, and memory is within a few MB of it. |
| **Non-blocking 1**: the check prices listing | **In the amendment**, with the 8,000-concept figure, which reproduces. | `fair.js`, `soak` 8,000 |
| **Non-blocking 2**: floors never handed back | **In the amendment.** 1,500 concepts over 30 properties list 25,025 relationships here, and round 1's rule lists 37,500. | `direct.js` on both rules |
| **Non-blocking 3**: the fuzz settings | **Named**, and they reproduce 338. | Re-run above |
| **Non-blocking 4**: `SKILL.md` | **Fixed**: "fewer or none once the read's budget for that line is spent", "may be a lower bound where class threads loop", "at least 1 when no route is listed", as the description says. | Read |
| **Non-blocking 5**: the test plan's M14 | **Fixed**, with why round 3's narrower change now passes: three other stops back it up. | Read |

### The merge with staging

The six conflicts are resolved correctly: the catalog's counts, STACK.md, SKILL.md, the wiring test, vite's CommonJS include and the loops sweep. Against staging (`git diff 57dbb69c2 HEAD`), each of the six files differs only by this story's own lines, so nothing of staging's was dropped. The counts are 109 planned, 90 built (graph 72, recounted from `src/operations/catalog/`) and 45 graph reads. Each read is listed once, `list-words`, `check-nodes` and `concept-integration` among them. In the loops sweep, staging's story took SW42 and SW43, so this story's case is now SW44. Its call still comes before the writes, and the test plan's two rows now name SW44, an edit the merge made outside the six conflicts. The operation still calls `integrationLines` with one argument, and its inputs are still `pov` and `tapestry`, so no caller can set a budget.

### Findings

#### Blocking

None.

#### Non-blocking

1. **"How little leaves a line with no route" describes its main shape more narrowly than the shape measured, and says more about the Explorer than holds** (ADR `0001-…md:225` and `:228`; ledger row `:14`; and "about 70" in Consequences `:153` and the row's title). Both phrasings come from round 4's review. The amendment took them over, so I checked them as fresh claims.
   - **The shape.** "Sharing one superset that sits over a set H above every owner superset" leaves out that the shared superset also sits directly over every owner superset (`fair.js`, `hub1`). Those 92 steps are counted in the 335 and 345 relationships. They give each added line a route of one step, so its check passes at 20 steps, and its search then spends its part in the cluster. Built as worded, without them, the shape leaves all 244 owner lines at 60 and at 70 added concepts, empties 9 at 100 and 142 at 150. So "about 70" holds for the shape measured, not for the shape described.
   - **The Explorer.** "In the Explorer the loss shows in the previews, most of all PROVIDES_VALUES_FOR's" holds for the cluster shapes from 100 on. At 70, all 86 emptied lines are SUBSUMES lines that fold into counts, so the Explorer shows none of the loss; only CLI and MCP readers see it. With no cluster, most of the emptied lines that are drawn are HAS_INSTANCE: 21 of 34 at 300 and 66 of 96 at 500 (`foldHubs` on each answer).
   - **Optional fix:** name the direct steps in the shape, and say that at 70 the loss shows only through the CLI and MCP, and from 100 in drawn previews of every kind. Optionally, add `{"shape":"none","soak":8000}` to the rule checks' README for the 8,000-concept figure.
2. **Test gap: the union cache's scope** (`src/operations/catalog/graph/_integration.js:513`). `unions` is made once for each B, which is right. Moved up beside the budget, so that every concept shares it, it passes all 30 tests and gives wrong answers. Reproduced with 5 rows: concept a has supersets S1 and S2, and both ENUMERATE properties of b1 and of b2. a's line into b2 then lists the ENUMERATES into b1's properties, with b1's property count. CI17i has one values target. **Optional:** a case where two concepts take values from the same set of two or more supersets.

Two of the changes give the same answer by construction and need no test:
- N12 drops `ordered()` on a line over several supersets. Its groups come in key order, each group's routes are in key order, and tapestryKeys are uuids of one length, so the joined list is already in the answer's order.
- N15 swaps the cap check and the cost check in `serve`. `direct.first` never holds more than 25, so the cap check never fires.

#### Harness friction

1. **Run alone with `node`, three registered suites run nothing and exit 0.** `test/dictionary-edit-concept.test.js`, `test/dictionary-wired-create.test.js` and `test/stack-free-npm-test.test.js` export `run()` and have no `require.main` runner, unlike the others. The safe wrapper's one-suite-at-a-time sweep, this Mac's stand-in for `npm test`, therefore gives each an empty log and exit 0. The Implementer's summary (`gate/logs/branch/summary.txt`) lists all three as passing, with no count. So would this review have. The earlier rounds' sweeps left the same empty lines: `gate/logs/explorer-sweep.txt` for the two dictionary suites, and `gate/logs/merged/` for stack-free-npm-test. Through `run()` all three pass. Needs a `meta` row in OPEN.md: give the three a runner, or have the sweep treat a run with no count line as a failure.

#### Not checked

- Statement 4's growth in Neo4j, and fresh owner and staging measures: they need a live stack, the owner's yes, or both. The statements and the walks are unchanged since round 4.

### Verdict
**PASS**

Round 4's three blocking items are met:
- The share's safeguards are pinned: every change round 4 named fails a test.
- Amendment 1 and the ledger row state the limit plainly, with figures that reproduce on the shipped code.
- The direct routes are gathered once, kept by selection and bounded, and what is left of the gathering is named, with figures, wherever the budget is described.

The merge with staging dropped nothing, and the gates are clean. The two non-blocking findings are a point of wording in Amendment 1 and one test case; the owner has findings fixed before the pull request.

The owner ratifies Amendment 1 (the read's work and answer bounded, the budget shared fairly, and its limit stated) and Amendment 2 (a selected concept's preview has "Open") at this gate. The story is marked Done.

## Round 6

**Reviewer:** Claude (acting as Reviewer). A focused round. Every figure the corrected texts give was re-run on the shipped rule, and my round 5 wording that they took over was checked as a fresh claim.
**Date:** 2026-12-20
**Diff:** `git diff c6450a0ca..1629760b5`, three commits, no code changed:
- Amendment 1's shape and what the Explorer shows, in the ADR (`:153`, `:225` to `:228`) and the ledger row (title, `:14`) (`5f5913dcc`);
- CI17j and the test plan's "Added at review round 5" (`c1959ff08`);
- the harness friction recorded as a recurrence on OPEN.md row 310 (`1629760b5`).

`origin/staging` has moved to `89bbc8624`: another epic's ADR and design, and new rows in the design words and guide (CH320 to CH353). A trial merge (`git merge-tree`, tree `f8a16f791`) is clean.

### Quality gates (run by reviewer, not trusted)

- **`npm test`: not run, by rule.** On this Mac the whole gate writes to the live agent-memory instance, so there is no `npm run gate:status` record to quote. CI runs the whole gate on the pull request. No code has changed since round 5's sweep of 277 suites at `e6da05f1f`.
- **Each suite alone, through the safe wrapper, on HEAD**, with no hit on the stubbed curl or docker in any log:
  - concept-integration: 31 passed, 0 failed;
  - headers-picture-lib: 11 passed;
  - headers-picture: 15 passed.
  - Through `run()`, because these print nothing when run by `node`: ledger-row-ids 6 passed; dictionary-edit-concept 35; dictionary-wired-create 28; stack-free-npm-test 6, with 1 skipped (G2, live stack only).
- **CI17j fails when it should.** In two scratch copies of HEAD I moved `const unions = new Map()` (`_integration.js:513`, inside `order.forEach`, the loop over concepts) out of that loop. One copy has it beside the budget (`:403`), the other just before `order.forEach` (`:455`). Each gives 30 passed, 1 failed, and the one that fails is CI17j. Its message shows a's line into b2 given b1's seven routes and 6 properties.
- **The trial merge with `origin/staging`**, each suite alone in the safe environment. That covers the 73 suites that read the design words or guide, which staging changed, and concept-integration. All 74 exit 0, with no hit on the stubbed curl or docker, and each prints its count: 1,021 passed, 0 failed, 0 skipped.
- **The rule checks**, `fair-drawn.js` on the shipped rule through the safe wrapper: 14 shapes. The figures table below gives eleven of them; the other three are in Non-blocking 1.
- `bash scripts/harness-lint.sh`: clean, before the commit and after it.

### What round 5 asked, checked again

| Round 5 item | Result | How it was checked |
|---|---|---|
| **Non-blocking 1**: the shape, and what the Explorer shows | **Fixed**, apart from one sentence the change now contradicts (new Non-blocking 1). The shape now names SA's direct relationships to the owner supersets. The relationship counts now count only relationships between sets, and each matches its shape. Every emptied-line count and every Explorer count reproduces. My round 5 suggestion, "from 100 in drawn previews of every kind", was wrong. In no run is a drawn empty preview a SUBSUMES line, so the amendment rightly gives the kinds measured instead. | `fair-drawn.js` (table below). I read how the picture folds lines (`explorerHeadersPicture.js:78-106`). A count's preview lists the concepts the count stands for, never routes (`HeadersPicture.jsx:101-109`, `PreviewPanel.jsx:455-466`), so a folded line has no preview of its own to come up empty. The X258 and X184 previews of a line to itself (`HeadersPicture.jsx:111-123`, `PreviewPanel.jsx:451-453`, `:468-483`) show the title alone and an empty list, as the text says. |
| **Non-blocking 2**: test gap, the union cache's scope | **Fixed**: CI17j (`test/operations/graph/concept-integration.test.js:2122-2159`). I re-worked its figures by hand. Into b1: 3 + 4 = 7 routes, and properties p00 to p05 make 6. Into b2: 1 + 2 = 3 routes, and q00 and q01 make 2. The test checks these on the full listing first. The case is round 5's: one concept over two supersets that both give values to two concepts. | It passes on HEAD and fails alone when the cache is moved out of the loop over concepts, in both places (above). |
| **Harness friction 1**: suites that export only `run()` | **Recorded on row 310, accurately, and as the ledger's rules allow.** 147 of the 492 `test/*.test.js` suites export `run()` with no `require.main` block; no suite in a subfolder lacks one. Through `run()` the three give 35, 28, and 6 with 1 skipped. Round 5's summary lists all three with exit 0 and no count (`gate/logs/branch/summary.txt:82`, `:83`, `:276`). Round 1's, round 3's and round 4's per-suite summaries list the two dictionary suites the same way (`explorer-sweep.txt`, `sweep-r3.txt` and `sweep-r4.txt`, `:79-80`). Round 4's trial-merge summary lists stack-free-npm-test the same way (`merged/summary.txt:267`). Round 2's summaries were overwritten. The scripts that wrote them, `explorer-sweep.sh` and `merged-sweep.sh`, have not changed since before round 1 and include those suites. **On the rules:** OPEN.md § "How to use this ledger" opens a new row only for a loose end "that has no other home". This one has row 310, which is still OPEN. The numbered table is closed to new lines, but a row's text can still change: a row is closed by flipping its Status in the table. Row 310 already records a 2026-10-09 recurrence in the same form. | Counted with `grep`. Ran the three suites through `run()`. Read the sweep summaries and scripts. Read § "How to use this ledger". ledger-row-ids passes (6 through `run()`) and L15 is clean. |

**The figures, re-run** (`fair-drawn.js`; relationships between sets are the script's `extraRelationships` less the added concepts' own links to their supersets):

| Shape | Between sets | Owner lines with no route | Drawn with an empty preview | Folded | To itself |
|---|---|---|---|---|---|
| SA direct and through H, 9-set cluster on H: 60 | 275 | 0 | 0 | 0 | 0 |
| the same: 70 | 275 | 86 (all SUBSUMES) | 0 | 86 | 0 |
| the same: 100 | 275 | 100 | 13 (12 PROVIDES_VALUES_FOR, 1 HAS_INSTANCE) | 85 | 2 |
| the same: 150 | 275 | 200 | 20 | 175 | 5 |
| the same: 200 | 275 | 150, all 55 PROVIDES_VALUES_FOR among them (the saved read has 55) | 56 | 87 | 7 |
| no cluster: 300 | 185 | 77 | 34 | 42 | 1 |
| no cluster: 500 | 185 | 162 | 96 (66 HAS_INSTANCE, 30 PROVIDES_VALUES_FOR) | 60 | 6 |
| without SA's direct relationships, `"direct":false`: 70 | 183 | 0 | 0 | 0 | 0 |
| the same: 100 | 183 | 9 | 7 | 0 | 2 |
| each on its own superset over H, cluster: 100 | 282 | 9 | 7 | 0 | 2 |
| the same, no cluster: 300 | 392 | 18 | 17 | 1 | 0 |

Every figure the ADR and the ledger row give matches. Each of the eleven reads took at most 78 ms, under the 130 ms the text gives. The added concepts make 9,200 lines at 100. Each prose shape is the shape its figures come from: `hub1` with `K` 9 or 0, `hub1` with `"direct":false`, and `hub`. The 183 figure shows that "without SA's own relationships" keeps the cluster.

### Findings

#### Blocking

None.

#### Non-blocking

1. **"The added concepts also draw about 92 lines each (9,200 at 100)" is untrue of the picture, and the paragraph now says so itself** (ADR `0001-…md:228`; ledger row `:14`, which also says "The Explorer still draws it" of a line with no route). Round 6 made "drawn" mean a line the picture does not fold. In that sense the picture draws none of the added concepts' lines. `foldHubs` folds all of them into counts: 6,440 at 70, 9,200 at 100 and 46,000 at 500 with no cluster.
   - At 70 and 100 the counts sit one on each added concept's card, with 94 on the owner's cards.
   - At 500 they are 92 counts on the owner's cards.
   - The picture then draws 57 lines at 70 and 100, fewer than the 84 it draws for the owner alone, because the owner's own lines fold as well.

   "So the attack shows in the picture" still holds: there are 70 or 100 more cards, each with a count, and the owner's cards gain counts. Round 5 accepted "draw 9,200 lines" from the answer's count of lines. That was my error, now in the record. And "The Explorer still draws it" holds only for a line no count folds; the row's new sentence just before it says so.
   - **Optional fix:** "The added concepts also bring about 92 lines each (9,200 at 100). The picture folds them into counts on their cards and the owner's, so the attack shows in the picture as cards and counts." In the row: "Where the picture draws it, its preview lists nothing."
   - **Also optional, in the two summary lines** (ADR Consequences `:153`; the row's title `:1`): neither names the 9-set cluster. Without it, 70 and 100 added concepts under SA, direct and through H, empty no owner line, and 200 empty 25 (`hub1`, `K` 0). "Can" still holds, because the cluster is one way to do it, but my round 5 Non-blocking 1 asked for exactly this kind of naming in the amendment.

Not taken up, and optional at round 5: a `{"shape":"none","soak":8000}` line in the rule checks' README. The 8,000-concept figure still has no recorded command.

#### Harness friction

None new. Row 310's recurrence is the one this story found.

#### Not checked

- Statement 4's growth in Neo4j, and fresh owner and staging measures. They need a live stack, the owner's yes, or both, and nothing they rest on has changed since round 4.
- Round 2's sweep summaries, which were overwritten (see the table above).
- The whole gate on the trial merge. Only the suites that read the design words or guide ran, plus concept-integration, because staging's new commits change only documents.

### Verdict
**PASS**

Round 5's two non-blocking findings are fixed. The amendment now names the shape its figures come from, and every relationship, emptied-line and Explorer count reproduces on the shipped rule. CI17j pins the union cache's scope: it passes on the shipped code and fails alone when the cache is moved out of the loop over concepts. The harness friction is recorded accurately on the row that already describes it. The one new finding is a sentence that the change to "drawn" now contradicts. The point it makes still holds, so the finding does not block; the owner may want it fixed before the pull request, as with round 5's.

The owner ratifies Amendment 1 (the read's work and answer bounded, the budget shared fairly, and its limit stated, with the shape and Explorer wording as revised here) and Amendment 2 (a selected concept's preview has "Open") at this gate. The story stays Done.

## Round 7

**Reviewer:** Claude (acting as Reviewer). A focused round on one wording commit. Every figure the new wording gives was re-run on the shipped rule, with the Implementer's script and with a check of my own. My round 6 wording, which the commit took over, was checked as a fresh claim.
**Date:** 2026-12-20
**Diff:** `git diff 70a441274..HEAD`, one commit, `55dc1def7`, wording only:
- in the ADR: Amendment 1's heading (`:208`), the Consequences line about 70 added concepts (`:153`) and the "Each read took under 130 ms" paragraph (`:228`);
- in the ledger row: its title (`:1`) and the "A line with no route listed" bullet (`:14`).

`git diff --quiet 70a441274 HEAD -- src test ui clients` confirms that no code or test changed. The heading's "revised at rounds 2 to 6" matches the ADR's history: one revision answers each of rounds 2 to 6.

`origin/staging`, fetched today, has moved to `3253856ff`. The new commits are another epic's story (tapestry-explorer-read #10: one CSS rule and its suite) and records. A trial merge (`git merge-tree`, tree `6e7a27a47`) is clean. Both sides change `test/registry.js` and `ui/src/pages/explorer/explorer.css`. In the merged tree the registry holds both sides' suites. `explorer.css` has 739 `{` and 739 `}`: HEAD's 738, plus staging's one new rule, `.explorer-choice[aria-pressed="true"] .explorer-bar`. No line this branch adds touches that selector.

### Quality gates (run by reviewer, not trusted)

- **`npm test`: not run, by rule.** On this Mac the whole gate writes to the live agent-memory instance, so there is no `npm run gate:status` record to quote. CI runs the whole gate on the pull request. No code or test has changed since round 5's sweep of 277 suites at `e6da05f1f`.
- **The trial merge, each suite alone in the safe environment.** This ran in a scratch copy of tree `6e7a27a47`, with the worktree's `node_modules` linked and the safe wrapper's environment pointed at that copy. It covers:
  - the 33 suites that read `explorer.css`;
  - `gate-side-by-side`, which expands the real registry;
  - through `run()`: `ledger-row-ids` (this ledger row's title changed) and `stack-free-npm-test`.

  All 36 exit 0. No log has a hit on the stubbed curl or docker (`grep -c safebin:` is 0 in each). Each prints its count: 480 passed, 0 failed, 1 skipped (stack-free-npm-test's G2, live stack only). Among them: headers-picture 15, pressed-choice-bar 4, appearance-a11y 7, gate-side-by-side 29, ledger-row-ids 6.
- **The rule checks, on the shipped rule** (`src/operations/catalog/graph/_integration.js`, unchanged since `5583b7aef`). They run with plain `node` and reach no service.
  - `fair-drawn-cards.js`, on the four shapes the brief names. Its addition to `fair-drawn.js` is one line (`:149`). It takes as owner cards the concepts at either end of a line between two owner concepts, then counts the counts on those cards and on the rest.
  - `r7check.js`, a check of my own: `fair-drawn.js` with my own counts added, in the scratchpad. It takes the owner cards from all 92 owner concepts, works out which lines each count holds from its `stands`, and counts per added concept. It ran the same four shapes, and 11 more for the summary lines (below).
  - `fair.js` with `{"shape":"none","soak":8000}`, the README's new line. It gives 8,093 concepts, and 7,999 of the 8,000 added lines keep no route, as Amendment 1 says (167 ms).
- `bash scripts/harness-lint.sh`: clean, before the commit and after it.

### The figures, re-run

| Shape (`hub1`) | The added concepts' lines | Of them drawn | Counts on added cards | Counts on the owner's cards (for the added lines + the owner's own) | Lines drawn | Drawn lines that touch an added concept |
|---|---|---|---|---|---|---|
| the owner alone (`{}`) | 0 | — | 0 | 2 (0 + 2) | 84 | 0 |
| 70, cluster of 9 | 6,440 (92 each, all SUBSUMES) | 0 | 70, one on each card | 94 (92 + 2) | 57 | 0 |
| 100, cluster of 9 | 9,200 (92 each) | 0 | 100, one on each card | 94 (92 + 2) | 57 | 0 |
| 500, no cluster | 46,000 (92 each) | 0 | 0 | 92 (92 + 0) | 148 | 0 |

The two scripts agree on every figure they share.
- Every added line is folded: none is drawn, and each sits in at least one count. None runs between two added concepts or from a concept to itself.
- Every drawn line is one of the owner's 236 lines between two different concepts. So the owner lines that fold number 152 for the owner alone, 179 at 70 and at 100, and 88 at 500.
- The owner's own two counts are the same in each shape: "concept header" HAS_INSTANCE leaving (91 lines) and "word" SUBSUMES leaving (61). At 500 a count needs more than 148 lines, so neither folds.
- The 86, 100 and 162 emptied lines reproduce as round 6 gave them, as do the 13 and 96 drawn lines with an empty preview.

Every number the new wording gives holds.

I also checked again why "Where the picture draws it, its preview lists nothing" holds. A line's preview lists `routeRows(line, …)` under X268 (`HeadersPicture.jsx:98`, `PreviewPanel.jsx:443-448`). `routeRows` builds its rows from `line.routes` (`explorerHeadersPicture.js:694-697`), so a drawn line with no route lists nothing.

### What round 6 asked, checked again

| Round 6 item | Result | How it was checked |
|---|---|---|
| **Non-blocking 1**: "draw about 92 lines each" is untrue of the picture; the row's "The Explorer still draws it" | **Fixed.** ADR `:228` now says that the added concepts bring about 92 lines each and the picture draws none of them. It says where the counts sit and what is drawn. Row `:14` says the same, and "Where the picture draws it, its preview lists nothing." My round 6 suggested wording was checked as a fresh claim. "94 on the owner's cards" counts the counts there correctly, but 2 of them are the owner's own (in new Non-blocking 1, also optional). | The table above, both scripts. |
| **Also optional**: the cluster in the two summary lines | **ADR `:153`: fixed, accurately.** "placed over every owner superset directly and through one more set that carries a cluster of 9 sets that only leads back" is exactly `hub1` with `K` 9. With it, 60 added concepts empty no owner line and 70 empty 86, so "about 70" holds. Without the cluster (`K` 0), 70 and 100 empty none, and 200 empty 25, as round 6 gave. **Row title `:1`:** it names the cluster but not H (new Non-blocking 1). | `r7check.js`: `hub1` with `K` 0 at 70, 100 and 200, and with `K` 9 at 60. |
| **Not taken up at round 6**: no command recorded for the 8,000-concept figure | **Recorded** in the rule checks' README, and it reproduces. | `fair.js` with soak 8000, above. |

### Nothing else says the added concepts' lines are drawn

A script of my own checked, sentence by sentence, the ADR, the ledger row, the story, the test plan, `docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md`, the operation's description (`concept-integration.js`) and OPEN.md. It looked for any claim that a line with no route or an added concept's line is drawn, or that every line is. It found four sentences, and each holds:
- ADR `:228` and row `:14`: the new wording.
- ADR `:120`: "a line that either end folds is not drawn".
- ADR `:234`: "The Explorer draws a line with no route as any other, but its preview then lists nothing." The words "as any other" carry the meaning: a line with no route is drawn or folded by the same rule as every line, and `:228` just above says which emptied lines fold. It says less than the row's old "The Explorer still draws it", and it holds.

The other uses of "draw" in these files mean that the read's answer holds a line: the catalog row and the operation's description on D66, and the test plan's CI14 and CI17a. They say nothing about the picture.

### Findings

#### Blocking

None.

#### Non-blocking

1. **The ledger row's title names the cluster but not where it sits. Built as worded, about 70 added concepts empty no owner line** (`ledger/2026-12-20-concept-integration-grows-with-concepts.md:1`). The title reads "about 70 concepts added under one superset placed over every owner superset, with a cluster of 9 sets that only leads back". Read plainly, the cluster sits on that superset. I built it that way: SA over every owner superset, the 9-set cluster on SA itself, and no H (`r7check.js`, shape `saCluster`). Then 60, 70, 100, 150, 200 and 300 added concepts leave all 244 owner lines as they were, and 500 leave 15. The figure needs the cluster on a second set, H, that SA also sits over, as ADR `:153` and the row's own bullet (`:14`) say. "Can" still holds as a claim that some such shape exists, and the body gives the exact shape, so this does not block. But it repeats round 5's Non-blocking 1: built as worded, the shape does not give "about 70".
   - **Optional fix:** use ADR `:153`'s wording in the title: "…under one superset placed over every owner superset directly and through one more set that carries a cluster of 9 sets that only leads back…".
   - **Also optional, if the paragraph is touched again** (ADR `:228`). At 70 and 100 the owner's cards carry 94 counts. 92 of them hold the added concepts' lines. The other 2 are the owner's own two counts above, which the owner alone also has. "It folds them into counts, … with 94 on the owner's cards" gives the right number of counts, but credits all 94 to the folding. "94 on the owner's cards, 92 of them for these lines" would be exact. At 500, all 92 hold the added lines.

#### Harness friction

None new.

#### Not checked

- Statement 4's growth in Neo4j, and fresh owner and staging measures. They need a live stack, the owner's yes, or both, and nothing they rest on has changed since round 4.
- The whole gate on the trial merge. Only these ran: the suites that read the one CSS file both sides change, the registry expansion, and the ledger-row and stack-free suites. Staging's other new files are its story's documents, ledger rows, and one suite (pressed-choice-bar, which ran), plus an edit to appearance-a11y (which ran).
- A UI build (`vite build`) of the merged tree. The merged CSS's braces balance and staging's rule is one standalone block, but I did not build it.

### Verdict
**PASS**

Round 6's finding is fixed. Amendment 1 and the ledger row now say that the picture draws none of the added concepts' lines. Every figure the new wording gives reproduces on the shipped rule, with the Implementer's script and with my own:
- 92 lines each: 6,440 at 70 and 9,200 at 100;
- one count on each added card;
- 94 counts on the owner's cards at 70 and 100, and 92 at 500;
- 57, 148 and 84 lines drawn;
- no drawn line touches an added concept.

The Consequences line names the measured shape exactly, and nothing else in the story's texts says the added lines are drawn. The one new finding is the ledger title's shape. The title still holds as "can", and the row's body gives the exact shape, so it does not block. The owner may want it fixed before the pull request, as with the earlier rounds' findings.

The owner ratifies Amendment 1 (the read's work and answer bounded, the budget shared fairly, and its limit stated, with the wording as revised at round 6) and Amendment 2 (a selected concept's preview has "Open") at this gate. The story stays Done.

### Check of bbd048285

**Diff:** `git diff a6cc7d2c2..bbd048285`, one commit, wording only: the ADR's "Each read took under 130 ms" paragraph (`:228`) and the ledger row's title (`:1`). `git diff --quiet a6cc7d2c2 HEAD -- src test ui clients` confirms that no code or test changed. It answers Non-blocking 1 above and its optional part.

Re-checked on the shipped rule with `r7check.js`. For each shape it counted the two hubs' lines straight from the read's answer, and checked each count's `stands` for added concepts:

| Claim | Holds? | What the check gives |
|---|---|---|
| At 70 and at 100, one count on each added concept's card | **Yes** | 70 and 100 counts, exactly one on each added card (SUBSUMES leaving, 92 lines each) |
| At 70 and at 100, 92 counts on the owner's cards hold the added lines, beside the 2 counts the owner alone has | **Yes** | 94 counts on the owner's cards. The `stands` of 92 of them (SUBSUMES arriving) include added concepts; the other 2 include none. Those 2 are "concept header" HAS_INSTANCE leaving (91 lines) and "word" SUBSUMES leaving (61), the same two counts the owner alone has |
| At 500 with no cluster, 92 counts on the owner's cards, all holding added lines | **Yes** | 92 counts on the owner's cards, each SUBSUMES arriving, each `stands` including added concepts; none on the added cards |
| At 500 the owner's own 2 counts unfold, because 91 and 61 no longer number more than a quarter of the 592 concepts in view (`foldHubs`, ADR `:120`) | **Yes** | 592 concepts in view, a quarter of which is 148. Concept header still leaves 91 HAS_INSTANCE lines and word 61 SUBSUMES lines, and neither is a count at 500. ADR `:120` gives the rule as worded |
| The ledger title takes ADR `:153`'s wording for where the cluster sits | **Yes** | Both lines hold the same phrase, "concepts added under one shared superset, placed over every owner superset directly and through one more set that carries a cluster of 9 sets that only leads back". That is exactly `hub1` with `K` 9: 60 added concepts empty no owner line and 70 empty 86 |

The paragraph claims only that the two counts unfold. Of their lines at 500, concept header's 91 HAS_INSTANCE lines are all drawn, and word's 61 SUBSUMES lines stay folded, now in the arriving counts on the owner's cards. That agrees with the paragraph's next sentence (148 lines drawn), so nothing needs changing.

**Gates:** `npm test` not run, by rule. `ledger-row-ids`, through `run()` in the safe wrapper on HEAD: 6 passed, 0 failed, no hit on the stubbed curl or docker. A fresh trial merge with `origin/staging` (`3253856ff`, unchanged) is clean (tree `0cfeea460`). `bash scripts/harness-lint.sh`: clean, before the commit and after it.

**Findings:** none. Non-blocking 1 and its optional part are fixed.

**Verdict:** **PASS** stands. The owner ratifies Amendments 1 and 2 at this gate, with Amendment 1's wording as revised at round 7. The story stays Done.
