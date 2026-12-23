# Test Plan: Story 6 — A set tag holds a long set name

**Story:** `engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md`
**ADR:** none (a bug with an obvious cause skips Architecture)
**Date:** 2026-12-22

Node has no layout, so the tests come in two parts:
- **In Node, on every run:** a new suite reads the rules `explorer.css` gives each piece, as the cascade settles them, and works out from them how tall a tag is for one, two, three and six lines.
- **In Chromium, by hand:** a check opens the built page with long names and measures it. It isn't part of the gate, because the gate runs no browser.

## Coverage map

The new suite is `test/tapestry-explorer-sets-workspace-long-names.test.js` (WN), on story 4's harness and fake graph, with one more set whose name is long. WN1 to WN4 look at three tags: a row's with its ×, a row's locked one, and one in the bar of selected sets. Each is read at 1024 px and over, and under it.

| Criterion | Tests | Browser check |
|---|---|---|
| AC1 Every name stays in its own box | WN1, WN2 | no line of a name leaves its box or its row, crosses another name, or stands over a tag, a control or another row; none is cut |
| AC2 One line while the row has room | WN3 | a name wraps only in a tag as wide as its row |
| AC3 A name wider than the row wraps, and the box grows | WN1, WN4 | the ×'s line is as tall as the box inside |
| AC4 The buttons and "Preview" stay together at the right | WN5, WN6, WN7 | they share a line where the row has room, and take more only where it hasn't; at 1024 px and over each of those lines ends at the row's right edge; under it each line of buttons starts at the left edge, under the tags, and "Preview" ends at the right |
| AC5 The bar keeps the same rules | WN1 to WN4, on the bar's tag | the same measures, with two and three sets selected |
| AC6 Nothing else changes | WP11 (amended), WN1; the other suites of the workspace, unchanged | one line is 28 px high; targets are 44 px and none overlap inside a row (see Edge cases for two rows); a locked tag's hint opens whole; a chooser opens where it does today |

WN0 checks the harness itself, on a box worked out by hand.

**The amended test.** WP11, in `test/tapestry-explorer-sets-workspace.test.js`, asked for a tag 28 px high. It now asks for a box at least 28 px high with no fixed height. WN1 holds that one line is exactly 28 px. This is the change the story names.

## Edge cases

- [x] A name with no space in it, such as a web address: it breaks (WN3, browser).
- [x] A name of 200 characters (browser).
- [x] An element whose own name is long (browser).
- [x] A row with no change control. Only the owner and the admins may open the Explorer, so the browser check has `list-set-links` fail, which leaves every row without controls. WN5 has a reader's role.
- [x] A set with a long name selected, so its button "Move out of {set}…" fills the row (WN7, browser).
- [x] A set whose name has no place to break, such as an `naddr1…`, with that set selected: it breaks inside "Move out of {set}…", so the button stays in its row (WN7, browser).
- [x] Two rows, one under the other: a target of the one can overlap one of the other's, as on staging, in fewer places. The row's height is the design's, so this story leaves it.
- [x] A larger or smaller font size set in the browser: one line stays 28 px high (WN1, browser).
- [x] A locked tag with a hint: nothing may cut the tag, or it would cut the hint too (WN2, browser).

## Test infrastructure

- **Runner:** the plain Node runner. The suite is stack-free and registered in `test/registry.js` after story 5's.
- **Firmware:** none needed, and no live API.
- **Browser check:** Playwright's Chromium on the built page. Each request to the API is answered inside the test from the same fake graph, and a write is refused. It opens 32 pages: 1440, 1024, 760 and 375 px, with controls and without, and with the superset, one, two and three sets selected. The script stays in the session's scratch folder, as the earlier stories' did. A second one opens 30 pages for the buttons' lines: 1920, 1440, 1280, 1024, 760 and 375 px, with the superset and with each of four sets selected, whose names have 38 to 200 characters.
- **At 375 px** the Explorer keeps its least width of 760 px and scrolls sideways, as it does today. So a tag there has the room it has at 760 px.
- **Not covered:** Safari and Firefox. The rules are plain flexbox, and one look in Safari after the merge would settle it.

## How to run

```
node test/tapestry-explorer-sets-workspace-long-names.test.js
```

## After the merge

The same measure on real names, reading only: physics glossary entry, memory fact and word on david.tapestry.ninja, once that instance has the change.

## Verification

Run on 2026-12-22 on the story's commit, 80302805c, with no change to the page:

```
WN0, WN2   PASS  (the harness; nothing cuts a name today, it spills)
WN1        FAIL  2 line(s), 40 px, stand inside the box's edge; the box is 28 px high and they run from -6 to 34
WN3        FAIL  the tag keeps its name's width (width: max-content) … got null
WN4        FAIL  beside 2 line(s) the ×'s line is at least 42 px high; got 26
WN5        FAIL  "Preview" stands in a box of its own at the row's end, not straight in the row
WN6        FAIL  "Add to a set…" and "Preview" share a box at the row's end
WP11       FAIL  a set tag's box has no fixed height, so a name that wraps stays inside it
```

The browser check finds faults on all 32 pages of today's build: 201 names out of their box, and 185 wrapped while their row had room.

**The tests can pass, and they catch the wrong fixes tried.** A throwaway fix in the scratch folder, not to be copied in, passes WN0 to WN6 and the page suites of stories 3, 4 and 5, and its 32 pages show no fault. The tests caught all 18 of the wrong versions of that fix tried then. Review round 1 found more that they missed: see "After review round 1".

## Results

Run on 2026-12-22 on the fix, bcf3dad7d:

- **In Node:** 144 of 144 suites pass: this story's, and the 143 that are safe to run on this machine. It is not the full gate, which CI runs. WN0 to WN6 and WP11 pass.
- **The build:** the CSS has 4,377 opening and 4,377 closing braces, and 145 `:is(`. Staging's has 4,376 and 145; the fix adds one rule.
- **In Chromium:** 32 pages, no fault.
- **On real names,** on david.tapestry.ninja at 1444 px, reading only. That instance doesn't have the change yet, so its rules were set for the visit in the browser's tab, and each row's end was wrapped there:

| Concept | Rows | Names out of their box, before and after | Names over each other, before and after | "Preview" off the right end, before and after | A typical row, before and after |
|---|---|---|---|---|---|
| word | 2,959 | 769, 0 | 711, 0 | 678, 0 | 49, 49 px |
| memory fact | 1,082 | 205, 0 | 168, 0 | 223, 0 | 157, 113 px |
| physics glossary entry | 55 | 36, 0 | 7, 0 | 0, 0 | 77, 93 px |

No set name on the three concepts is wider than its row at that width, so no tag there is taller than one line. The first count on word gave 3 rows with "Preview" off the right end: they had scrolled in between the wrapping and the measure. A second pass, with every row wrapped, gave none.

### After review round 1

Run on 2026-12-22, with the round's findings fixed:

- **New in the tests:** WN7, for the row's buttons when the selected set has a long name. WN1 also asks that two lines of tags stand far enough apart. WN3 refuses a width or a least width on the box of the tags, and a greatest or fixed width on a name. It now accepts a tag that keeps its width by not shrinking. WN5 refuses a width, a least width or a basis on the row's end.
- **WN7 failed first,** on the fix as it stood at the review: `at 1024 px and over: each line of explorer-set-list-controls stands at the right end (justify-content: flex-end); got normal`. It passes with the change.
- **Wrong versions:** 37 tried, the five the review names among them, and 34 are caught. The other three show no fault on the 12 pages tried: no greatest width on the row's end, no wrapping in it, and a × that may shrink. A right fix written the other way passes.
- **The buttons' lines, 30 pages:** no fault. The fix as it stood at the review has 44 faults there, all at 1024 px and over.
- **The 32 pages:** no fault, on the new build.
- **The build:** the CSS has 4,378 braces each way and 145 `:is(`.

### After review round 2

Run on 2026-12-22, with the round's findings fixed:

- **New in the tests:** WN7 also asks that a name with no space breaks inside "Move out of {set}…", that the button has no fixed size, and that "Preview" ends its line at the right. WN5 refuses a basis of 100% at 1024 px and over.
- **WN7 failed first,** on round 1's fix: `"Move out of {set}…" breaks a name with no space in it, or it is wider than its row and leaves it at the left (overflow-wrap: anywhere); got null`. It passes with the change.
- **Wrong versions:** 43 tried, and 40 are caught. The other three are those named above.
- **A sweep of names, 280 pages:** 20 kinds of set name, each selected alone and beside a second set, at up to seven widths from 375 to 1920 px, with change controls and without. The kinds: one letter; short; 42, 65, 77, 80 and 200 characters with spaces; hyphens, dots, low lines and no-break spaces; 60, 80, 100 and 400 characters with no place to break; 120 capital W's; a long word among short ones; Chinese, Arabic and emoji. It looks for a control or a tag cut at either edge, text out of its button, a line of buttons out of place, and the faults of the 32 pages. The fix has none, and no row is worse than on staging's build. On round 1's fix, three of the kinds give 75 places worse than staging, so the sweep does see round 2's fault.
- **The build:** the CSS has 4,379 braces each way and 145 `:is(`.
- **Not this story's:** the list's title and the line under it don't break a name with no space, so the page scrolls sideways on 47 of the 280 pages, the same as on staging. Ledger row `2026-12-22-sets-title-unbroken-name` holds it.

### After review round 3

Run on 2026-12-22, with the round's findings fixed:

- **New in the tests:** WN1 asks for 28 px with the browser's font size at 12, 16 and 24 px.
- **WN1 failed first,** on round 2's fix: `one line's box is 28 px high with the browser's font size at 24 px too, since the line itself stays 20 px; got 40`. The name's padding followed the font size, and nothing else in the tag's height does. It passes with the padding in px.
- **Font sizes in Chromium,** at 1440 and 760 px: one line is 28 px at 12, 16, 20 and 24 px. Round 2's fix gives 34 px at 20 and 40 px at 24. At 12 px the lines of tags stand 12 px apart, not 16, so their targets overlap, as on staging.
- **Wrong versions:** 44 tried, and 41 are caught.
- **The 280 pages and the 32 pages again,** on the new build: no fault, and no row worse than on staging's.
- **The build:** the CSS has 4,379 braces each way.

The look after the merge stays to do, on the real build, and one look in Safari.
