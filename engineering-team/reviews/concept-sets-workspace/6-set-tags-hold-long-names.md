# Review: Story 6 — A set tag holds a long set name

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff origin/staging...HEAD` (HEAD dc877d9e7; staging at 89116ce39), 11 files, +700 −50:
- 80302805c: the story, the epic's list and the ledger row;
- e2f55b40c: the failing tests and the test plan;
- bcf3dad7d: the fix, 3 files;
- dc877d9e7: the checks, recorded in the test plan.

**Story:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md` · **ADR:** none (a bug, Architecture skipped) · **Test plan:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.test-plan.md`

**Verdict:** PASS (round 3, 2026-12-22). Rounds 1 and 2 each had one blocking finding, and their findings are fixed. Round 3's one non-blocking finding and two nits are fixed too. See "Round 3 (2026-12-22)" at the end.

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

   At 1024 px both start 8 px from the left edge too. The independent check puts the change at 1440 px between 78 and 80 characters; from 68, "Preview" already takes a line of its own. Staging does no better, and nothing is hidden or cut. But the criterion has no exception, and the test plan doesn't name one.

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

## Verdict (round 1)

**CHANGES_REQUESTED**

## Round 2 (2026-12-22)

On b418c568e, which fixes round 1's findings. Staging hasn't moved.

**Gates.** 144 of 144 suites exit 0. The recorded gate: `Overall: PASS — 131 passed, 0 failed, 1 skipped across 8 suites · record tmp/gate-runs/20261223T013417Z-72096-71c6.json`. `harness-lint: clean (0 violations)`. The build's CSS has 4,378 braces each way and 145 `:is(`.

**Round 1's findings.**

| Finding | Now |
|---|---|
| Blocking 1, the buttons at the left edge | Fixed. No fault on my 30 pages, where the fix as it stood has 44. The independent check ran its own script on 216 pages and found none. |
| Non-blocking 1, the tests' gaps | Fixed. All five wrong changes are caught. |
| Non-blocking 2 and 3, the ledger | Fixed. |
| The five nits | Fixed, but the plan's figures for the second are wrong (Non-blocking 3 below). |

**Independent check.** The same subagent read the correction and reported every finding below. I checked the blocking one and the first two others by running them. The third is its own correction of its own figure.

### Blocking

1. **`ui/src/pages/explorer/explorer.css:3876` and `:3921`: with a set selected whose name can't break, the row's buttons run off its left edge, where nothing scrolls to them.** "Move out of {set}…" can't wrap a long name with no space or hyphen in it, such as an `naddr1…`, so it is wider than the row. The row's end stands at the right, so what doesn't fit goes out at the left. Measured with a name of 100 characters:

   | Window | Staging | This branch |
   |---|---|---|
   | 760 px | "Add to a set…" is whole; 73% of "Move out of…" shows, from its start | **"Add to a set…" is out of sight**; 73% of "Move out of…" shows, without its start |
   | 1024 px | "Move out of…" starts in view; 61% shows, and the list scrolls to the rest | its first 378 px are cut |
   | 1440 px | the same, 87% shows | its first 122 px are cut |

   At 1024 px a name of 70 characters is enough. It was so in round 1's build too, and round 1 missed it: its name with no space had hyphens, where a browser can break it. AC4 isn't met there, and a control that staging shows is gone.

   Asked change: let the buttons break such a name, `overflow-wrap: anywhere` on `.explorer-set-list-controls .explorer-chooser-wrap`. Tried as a style at 760, 1024 and 1440 px with names of 70 and 100 characters: both buttons show whole, in their places, and no line of buttons is out of place. Add a test for it, and such a name to the browser check.

### Non-blocking

1. **`test/tapestry-explorer-sets-workspace-long-names.test.js`, WN7: nothing checks where "Preview" stands when it has a line of its own.** Without `justify-content: flex-end` on the row's end, "Preview" goes to the left, and the tests pass.
2. **The same file, WN5: a basis of 100% on the row's end passes at 1024 px and over.** Then the buttons take a line of their own even beside short tags. Only the narrow layout needs that allowance, and the plan says WN5 refuses a basis.
3. **Test plan, "Two rows, one under the other": the figures 193 and 24 count some tags twice.** The independent check gives 142 on staging and 22 on the fix, and says staging's overlaps reach farther than 11 px. Suggested: leave the figures out.

### Seen on the way, not this story's

- The list card's title, and the line under it, don't break such a name either, so the page scrolls sideways at 760 px, as it does on staging. Suggested: a ledger row.

## Verdict (round 2)

**CHANGES_REQUESTED**

## Round 3 (2026-12-22)

On 50c33b653, which fixes round 2's findings, and then on 474d457ea, which fixes this round's. Staging hasn't moved, and no open PR changes the same files.

**Gates, on both.** 144 of 144 suites exit 0. The recorded gate on the last commit: `Overall: PASS — 131 passed, 0 failed, 1 skipped across 8 suites · record tmp/gate-runs/20261223T021747Z-17987-ed9a.json`. `harness-lint: clean (0 violations)`. The build's CSS has 4,379 braces each way. CI still has to run the full gate, which can't run on this Mac.

**Round 2's findings.** All four are fixed. With names of 63 to 150 characters and no place to break, the independent check found both buttons whole and in place at 1440, 1024 and 760 px. The tests now catch the two wrong changes named there, and the two wrong figures are gone.

**What was looked for this time.** Two blocking findings had each come one round late, so both of us looked for kinds of case not tried before:
- **My sweep:** 20 kinds of set name on 280 pages, compared with staging's build. No fault, and no row is worse than on staging. On round 1's fix the same sweep gives 75 places worse than staging.
- **The independent check:** the preview panel open beside the list; a row during and after a change, with firmware safety on and off; resizing across 1024 px; a list of 363 rows; larger text, wider text spacing and forced colours; and 12 still pages in macOS's own WebKit. It found one fault from this change, the first below.

### Findings, all fixed

1. **Non-blocking. `ui/src/pages/explorer/explorer.css`, `.explorer-set-tag-name`: one line was no longer 28 px high when the browser's font size isn't 16 px (AC6).** The name's padding was in rem, and the rest of the tag's height is in px. I measured 34 px at a font size of 20 and 40 px at 24, where staging has 28 at 20 by the independent check's measure. Nothing overlapped or was cut. Now 28 px at 12, 16, 20 and 24, and WN1 asks for it.
2. **Nit.** The plan gave two of the sweep's name lengths wrong: 42 and 77 characters, not 38 and 76.
3. **Nit.** The ledger row on the list's title didn't name two other places that don't break such a name: the refusal's panel and the take-out card.

The independent check suggested the fix for the first and tried it. It hasn't read the commit that carries it. I repeated the sweep, the 32 pages and the tests on that commit.

### Seen on the way, not this story's

- A list of more than 200 rows draws every row once the window narrows below 1024 px, on staging too. Ledger row `2026-12-22-sets-narrowed-list-draws-all`.

### Spec adherence now

AC1 to AC6 are met on the built page in Chromium, each with a test: AC1 WN1 and WN2; AC2 WN3; AC3 WN1 and WN4; AC4 WN5, WN6 and WN7; AC5 WN1 to WN4; AC6 WP11, WN1 and the workspace's other suites.

### Still to do after the merge

- The same look at real names, reading only, on the real build.
- One look in Safari itself. Firefox hasn't been tried.

## Verdict

**PASS**
