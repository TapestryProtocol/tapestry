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
| AC4 The buttons and "Preview" stay together at the right | WN5, WN6 | "Preview" ends at the row's right edge; the buttons share its line where the row has room; under 1024 px the first button starts at the left edge, under the tags |
| AC5 The bar keeps the same rules | WN1 to WN4, on the bar's tag | the same measures, with two and three sets selected |
| AC6 Nothing else changes | WP11 (amended), WN1; the other suites of the workspace, unchanged | one line is 28 px high; targets are 44 px and none overlap; a locked tag's hint opens whole; a chooser opens where it does today |

WN0 checks the harness itself, on a box worked out by hand.

**The amended test.** WP11, in `test/tapestry-explorer-sets-workspace.test.js`, asked for a tag 28 px high. It now asks for a box at least 28 px high with no fixed height. WN1 holds that one line is exactly 28 px. This is the change the story names.

## Edge cases

- [x] A name with no space in it, such as a web address: it breaks (WN3, browser).
- [x] A name of 200 characters (browser).
- [x] An element whose own name is long (browser).
- [x] A row with no change control. Only the owner and the admins may open the Explorer, so the browser check has `list-set-links` fail, which leaves every row without controls. WN5 has a reader's role.
- [x] A locked tag with a hint: nothing may cut the tag, or it would cut the hint too (WN2, browser).

## Test infrastructure

- **Runner:** the plain Node runner. The suite is stack-free and registered in `test/registry.js` after story 5's.
- **Firmware:** none needed, and no live API.
- **Browser check:** Playwright's Chromium on the built page. Each request to the API is answered inside the test from the same fake graph, and a write is refused. It opens 32 pages: 1440, 1024, 760 and 375 px, with controls and without, and with the superset, one, two and three sets selected. The script stays in the session's scratch folder, as the earlier stories' did.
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

**The tests can pass, and they catch wrong fixes.** A throwaway fix in the scratch folder, not to be copied in, passes WN0 to WN6 and the page suites of stories 3, 4 and 5, and its 32 pages show no fault. Of 18 wrong versions of that fix, the tests caught all 18.

## Results

Run on 2026-12-22 on the fix, bcf3dad7d:

- **In Node:** 144 of 144 suites pass: this story's, and the 143 that are safe to run on this machine. It is not the full gate, which CI runs. WN0 to WN6 and WP11 pass.
- **The build:** the CSS has 4,377 opening and 4,377 closing braces, and 145 `:is(`, as before.
- **In Chromium:** 32 pages, no fault.
- **On real names,** on david.tapestry.ninja at 1444 px, reading only. That instance doesn't have the change yet, so its rules were set for the visit in the browser's tab, and each row's end was wrapped there:

| Concept | Rows | Names out of their box, before and after | Names over each other, before and after | "Preview" off the right end, before and after | A typical row, before and after |
|---|---|---|---|---|---|
| word | 2,959 | 769, 0 | 711, 0 | 678, 0 | 49, 49 px |
| memory fact | 1,082 | 205, 0 | 168, 0 | 223, 0 | 157, 113 px |
| physics glossary entry | 55 | 36, 0 | 7, 0 | 0, 0 | 77, 93 px |

No set name on the three concepts is wider than its row at that width, so no tag there is taller than one line. The first count on word gave 3 rows with "Preview" off the right end: they had scrolled in between the wrapping and the measure. A second pass, with every row wrapped, gave none.

The look after the merge stays to do, on the real build.
