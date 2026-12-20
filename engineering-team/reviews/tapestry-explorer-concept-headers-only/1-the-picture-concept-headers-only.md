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
