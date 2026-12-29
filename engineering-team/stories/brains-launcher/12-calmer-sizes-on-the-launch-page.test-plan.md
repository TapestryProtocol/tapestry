# Test Plan: Story 12: Calmer sizes on the launch page

**Story:** `engineering-team/stories/brains-launcher/12-calmer-sizes-on-the-launch-page.md`
**ADR:** none
**Date:** 2026-12-29
**Status:** Draft, awaiting the owner's approval

## Coverage map

The new tests are in `deploy/launcher/test/page-sizes.test.js`. They read the sizes that `page.css` states, for the parts that
`index.html` and `page.js` name, at every width of the window.

| Criterion | Test name |
|---|---|
| AC-1 | #12 AC-1: no type on the page can get larger than 56px |
| AC-1 | #12 AC-1: only the statement of the front door is larger than the name of the page |
| AC-1 | #12 AC-1: a section is at most 22px, and the name of a brain, a figure and a typed name at most 20px |
| AC-1 | #11 AC-7: no text on the page is set under 14px |
| AC-2 | #12 AC-2: no button is set taller than 48px |
| AC-2 | #12 AC-2: on a narrow page a button is still 44px tall for a finger |
| AC-2 | #12 AC-2: the name field is at most 56px tall and the top bar at most 64px |
| AC-3 | #12 AC-3: the bar of a brain does not start out taller than its words |
| AC-5 | the tests of story 11, in `page.test.js` and `page-actions.test.js`, unchanged |

## Checked in a browser

The tests have no layout, so these are measured in Chromium with made-up answers from the launcher. They are not in the repo.

- AC-1 and AC-2: the largest type and the tallest button in each state of the page, at 1440 and 390 pixels wide.
- AC-3: the height of each row in a list of seven brains.
- AC-4: the front door and the list of seven brains at 1440 by 900, and the front door at 1280 by 720.
- AC-5: each state at 320, 390, 700, 820 and 1440 pixels wide and at 200% zoom, in light and dark. The checks are for
  accessibility faults and for anything wider than the window. Whether a thread touches a word is looked at in the pictures.

## Not checked

Other browsers than Chromium, and a real phone.

## How to run

```
cd deploy/launcher && npm test
```

## Verification

Each limit was tried by putting an old size back in `page.css`, one at a time. The 44px of a button on a narrow page was
tried with 40px, which is too small. The test for that limit failed each time.
