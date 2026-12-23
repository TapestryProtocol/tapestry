# Review: Story 6 — A set tag holds a long set name

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` (HEAD dc877d9e7; staging at 89116ce39), 11 files, +700 −50:
- 80302805c: the story, the epic's list and the ledger row;
- e2f55b40c: the failing tests and the test plan;
- bcf3dad7d: the fix, 3 files;
- dc877d9e7: the checks, recorded in the test plan.

**Story:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md` · **ADR:** none (a bug, Architecture skipped) · **Test plan:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.test-plan.md`

**Verdict:** CHANGES_REQUESTED (round 1). One blocking finding, three non-blocking and five nits.

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so it was not run. CI runs it on the PR.

- [x] **144 of 144 suites exit 0** through the safe wrapper: every `test/tapestry-explorer-*.test.js`, every suite that renders through `test/helpers/jsxRender.js`, and the operation suites of the calls this page makes.
- [x] The workspace's seven suites and the registry check, as one recorded gate: `Overall: PASS — 130 passed, 0 failed, 1 skipped across 8 suites · record tmp/gate-runs/20261223T010256Z-53033-2718.json`.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] The UI builds. The built CSS has 4,377 braces each way and 145 `:is(`.
- [ ] `npm run test:playwright`: not run. The browser checks stand in for it.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._

## Browser checks (Chromium, the built page, every API answer made up)

| Check | Result |
|---|---|
| The test plan's 32 pages | No fault, as recorded. |
| One long set selected, so "Move out of {set}…" is long: 12 pages, at 1440, 1024 and 760 px | No name leaves its box and no button's text leaves the button. **At 1440 and 1024 px the buttons leave the right end** (Blocking 1). |
| Three wrong versions of the fix that the tests let through: no greatest width on the row's end, no wrapping in it, a × that may shrink | No fault shows on those 12 pages. |

## Independent check

A Reviewer subagent that hadn't written the code read the same diff, with the paths and no conclusions of mine. It reported every finding below. I checked Blocking 1 and Non-blocking 1 by running them, and Non-blocking 2 and 3 and nits 1, 3, 4 and 5 by reading. Nit 2 rests on its measure. It also laid nine still copies of the page out in macOS's own WebKit and found no fault. Nothing was clicked there, so Safari still needs a look.

## Spec adherence

| Criterion | Tests | Verdict |
|---|---|---|
| AC1 Every name in its box | WN1, WN2 | Met. |
| AC2 One line while the row has room | WN3 | Met on the page. The test leaves gaps (Non-blocking 1). |
| AC3 A name wider than the row wraps, and the box grows | WN1, WN4 | Met. |
| AC4 Buttons and "Preview" together at the right | WN5, WN6 | **Not met for a long set name** (Blocking 1). |
| AC5 The bar of selected sets | WN1 to WN4 | Met. |
| AC6 Nothing else changes | WP11, WN1, the other suites | Met. With short names every box stands where it did, but for the regrouping AC4 asks for. |

## Things tests can't catch

- [x] No secrets, no debug output, no commented-out code.
- [x] No new token, colour, string, dependency or tooling. Nothing under `product-team/`.
- [x] The choosers, the hints, the Tab order, the drag's grab area, the focus rings and the dark appearance work as before.
- [x] No open PR changes the same files.

## Findings

### Blocking

1. **`ui/src/pages/explorer/explorer.css:3921`: with a long set selected, the row's buttons go to the left edge at 1024 px and over.** AC4 says they go to the next line "together, still at the right". Measured at 1440 px, with a set whose name has 80 characters selected:

   | | From the row's left edge | From its right edge |
   |---|---|---|
   | "Add to a set…" | 8 px | 712 px |
   | "Move out of {set}…", on the line below | 8 px | 149 px |
   | "Preview", on the line below that | 780 px | 8 px |

   At 1024 px it is the same. The independent check puts the change at 1440 px between 78 and 80 characters; from 68, "Preview" already takes a line of its own. Staging does no better, and nothing is hidden or cut. But the criterion has no exception, and the test plan doesn't name one.

   Cause: `.explorer-set-list-controls` wraps its buttons and doesn't say where a short line stands, so it starts at the left.

   Asked change: at 1024 px and over, set the controls' lines at the right (`justify-content: flex-end`). Tried as a style on the same 12 pages: both buttons end 8 px from the right edge, the layout under 1024 px doesn't change, and no fault shows. Add a test for it. Three pieces can't share one line when the label alone fills it, so AC4 also needs a few words: they stay at the right, on as many lines as they need.

### Non-blocking

1. **`test/tapestry-explorer-sets-workspace-long-names.test.js:308`: the tests miss the likeliest ways for this bug to return.** WN3 reads only the greatest width of the box that holds the tags. These five wrong changes pass this story's suite and story 3's, and the independent check measured faults from each in the browser:
   - on the tags' box: `min-width: 0`, a fixed width of 50%, or `gap: 0`;
   - on the tag's name: `max-width: 240px`;
   - on the row's end: `min-width: 0` with `flex-basis: 0`.

   So the test plan's "they catch wrong fixes" says too much. Suggested: WN3 and WN5 refuse them, and the plan gives the new count.
2. **`ledger/2026-12-22-sets-long-tag-names-overlap.md:28` cites a row that isn't on this branch,** `2026-12-22-long-names-left-out-of-checks`. It is in the book's close, which isn't merged. Suggested: say the close will open it.
3. **No row carries the new rule to the design side.** The story says a ledger row does (line 49). The bug's row notes the gap in the guide but will be closed with the fix. Suggested: an open row of its own.

### Nits

1. `test/tapestry-explorer-sets-workspace-long-names.test.js:300`: WN3 accepts only `width: max-content`, so a right fix written another way, such as `flex: none`, would fail.
2. Test plan, line 22: "none overlap" was measured inside a row. Between rows, targets still overlap by up to 11 px, in fewer places than on staging.
3. Story, AC2: tags go "under" the element's name. When the widest tag fits beside the name, they stack beside it.
4. `engineering-team/audits/concept-sets-workspace/book.md:25` gives stories 1 to 6 as Loom tasks. Story 6 has none, and the epic now says so.
5. Test plan, "Results": the CSS braces are not "as before". Staging has 4,376, and the fix adds one rule. The `:is(` count is the same.

### Harness friction

1. None.

## Verdict

**CHANGES_REQUESTED**
