# Test Plan: Story 13: The launch page in Linen

**Story:** `engineering-team/stories/brains-launcher/13-the-launch-page-in-linen.md`
**ADR:** none
**Date:** 2026-12-29
**Status:** Draft, awaiting the owner's approval

## Coverage map

The new tests are in `deploy/launcher/test/page-linen.test.js`, and two that read sizes are in `page-sizes.test.js`.

| Criterion | Test name |
|---|---|
| AC-1 | #13 AC-1: the page starts in Linen |
| AC-1 | #13 AC-1: both looks set the same colours in light and in dark |
| AC-2 | #13 AC-2: the stylesheet has rules for each part of the page in both looks |
| AC-2, AC-3 | #13 AC-3: a page in Kilim gets leaning bars, and a page in Linen gets sheets and plain rows |
| AC-3 | #13 AC-3: when the look changes, the next drawing is in the new one |
| AC-3 | #13 AC-3: in both looks the thread stops at a stopped brain |
| AC-4 | #13 AC-4: the size limits of story 12 are read from Linen's rules too |
| AC-4 | #13 AC-4: Linen sets sentences at 15.5px and nothing under 13px |
| AC-5 | #13 AC-5: the stylesheet names no file or address outside itself |
| AC-5 | #13 AC-5: the page asks for its own script and stylesheet and nothing else |
| AC-6 | the tests of stories 11 and 12 |

## Tests of earlier stories that change

- `#11 AC-7: no text on the page is set under 14px`. Linen's small text starts at 13px, so a rule for Linen may go down to
  13px. Every other rule is still held to 14px.
- `#12 AC-1: only the statement of the front door is larger than the name of the page`. The statement now has a rule in each
  look, so the list holds two.
- `#11 AC-11: a running brain that waits to be destroyed is drawn as there, and a queued launch as not there`. It looked for
  Kilim's white bar. It now looks for Linen's tinted start, then changes the look to Kilim and looks for the bar.
- `page-stand-in.js`, which the tests share, now gives the page its `<html>` element and the skin set on it.

## Checked in a browser

The tests have no layout, so these are looked at and measured in Chromium with made-up answers from the launcher. They are not
in the repo.

- AC-2: each state of the page in Kilim, before and after, compared pixel by pixel.
- AC-4: the front door at 1440 by 900 and 1280 by 720, and the list of seven brains at 1440 by 900.
- AC-6: each state in Linen at 320, 390, 700, 820 and 1440 pixels wide and at 200% zoom, in light and dark, with a check for
  accessibility faults and for anything wider than the window in each.

## Not checked

Other browsers than Chromium, and a real phone.

## How to run

```
cd deploy/launcher && npm test
```

## Verification

Before the look was built, nine of the ten new tests failed. The tenth, that the page asks for its own script and stylesheet
and nothing else, was already true and guards it. With the look in place, one value was changed at a time for each new test,
and the test failed each time.
