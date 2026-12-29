# Test Plan: Story 2, One bar and Linen on a brain

Story: `engineering-team/stories/brain-home/2-one-bar-and-linen-on-a-brain.md`
ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`
Date: 2026-12-29
Status: Waiting for the owners' approval

## Coverage map

All twelve tests are in `test/brain-bar-and-linen.test.js`. Before the code was written nine of them failed. BB3, BB4 and BB6 passed, since they hold what must not change. The last column is a second check: one fault put into the finished code, and the tests that then failed.

| Criterion | Test | With one fault put in |
|---|---|---|
| AC1, AC2 | BB1: the bar's parts and their order on each of the four pages, with Advanced off and on | the logo's name taken out: BB1, BB2 |
| AC1, AC3 | BB2: the same bar on the Explorer in every state of its gate, with no wordmark and no "Your instance" | the owner's line put back: BB2 |
| AC3 | BB3: the Explorer's account menu gets the same props on a brain as off one | the note left out: BB3 |
| AC4 | BB4: off a brain the Explorer's bar, element by element | another name on the home link: BB4 |
| AC5 | BB5: the kept answer picks the Explorer's bar before the first read answers, and the read settles it | the kept answer ignored: BB5 |
| AC1 | BB6: one file holds the bar's markup | a second use of its class: BB6, BB4 |
| AC2, AC6 | BB7: the logo and the small mark have the launch page's shapes and colours, each for its ground, with the mark under 700 px | no version for dark grounds: BB7 |
| AC7, AC8 | BB8: which addresses wear Linen, on a brain and off one | Linen on any install: BB8, BB9, BB10 |
| AC5 | BB9: loading the app is enough for a browser that kept "yes", and blocked storage is harmless | the kept answer not read: BB9 |
| AC5, AC7, AC8 | BB10: each page puts Linen on and takes it off, for an owner, an admin, a guest and a signed-out visitor | the page not told when the answer changes: BB10 |
| AC8 | BB11: every rule needs the attribute and a part of the brain's pages, and has no colour, font, shadow or corner of its own | one selector without the attribute: BB11 |
| AC9 | BB12: contrast in both looks, and a ground under every edge | an edge with no ground: BB12 |

## Changed tests

- LN6 (`test/tapestry-explorer-linen.test.js`) now names the four pages that say whether the install is a brain, beside the two that always wear Linen. LN4's title says that it covers installs that are not a brain.

## Checked in a browser

Chromium against a stand-in for the server: 124 pages and states at 390, 700, 820, 1100 and 1440 px in Light and Dark, and 15 of them at 320, with everyday data and with a long address and name. That is 1,270 pictures from the build this story started from and 1,270 from this one.

- Off a brain, and on the pages of a brain this story leaves alone: 457 of the 510 pictures are the same file. The other 53 differ by a few levels of colour in a few dozen pixels, and one by 47 levels round a table row. The starting build drawn twice differs from itself in the same way, that one picture included.
- `data-skin` removed: on Home, Connect, Advanced, Settings and their menus, every difference from the starting build lies inside the 64 px of the bar.
- axe-core: no page has a kind of fault it didn't have. On the brain's own pages the contrast faults go from 265 elements to none. The other faults (headings, labels and landmarks in the older cards of Settings) are in the markup, and their counts are the same. axe can't work out contrast over the ground's gradient, so the text there was measured apart, against the page's base colour in the browser and against both ends of the gradient in BB12. The lowest is 5.15:1.
- First paint, with each answer of the server held for 200 ms: a browser that kept "yes" has the bar and Linen in the app's first drawing on all five addresses. With no kept answer the earlier look stands until the install answers, about 0.9 s after the first drawing.
- Keyboard: each stop in the bar shows its focus. Escape closes the menu and returns focus to the account button. A click outside closes it and leaves focus on the page, as before.

The logo's files were replaced after those runs. Home, Connect, Advanced, Settings and the Explorer's concepts table were then drawn again at 320, 390, 700, 1100 and 1440 px, 90 pictures. The bar is one line of 64 px in each.

## Not covered

- A running brain, and any browser but Chromium.
- A screen reader.
- How a page looks. No test in this repo opens a browser, so a change that only looks wrong passes.

## How to run

```
node test/brain-bar-and-linen.test.js
```
