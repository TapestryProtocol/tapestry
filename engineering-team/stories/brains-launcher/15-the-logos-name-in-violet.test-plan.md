# Test Plan: Story 15: The logo's name in violet

**Story:** `engineering-team/stories/brains-launcher/15-the-logos-name-in-violet.md`
**ADR:** none
**Date:** 2026-12-30
**Status:** Draft, awaiting the owner's approval

## Coverage map

The three tests below failed on the code this story started from.

| Criterion | Test | File |
|---|---|---|
| AC-1 | #15 AC-1: the logo's name is painted with one gradient, and each part of the mark is one solid colour | `deploy/launcher/test/page-look.test.js` |
| AC-1 | #15 AC-1: every rule that colours the mark colours the name for the same ground | `deploy/launcher/test/page-look.test.js` |
| AC-2, AC-3 | BB7: both files have the launch page's shapes, gradient and colours for their ground, and the small marks have no gradient | `test/brain-bar-and-linen.test.js` |
| AC-2 | LS9, unchanged: which file goes on which ground | `test/brain-look-switch.test.js` |

## Checked in a browser

Chromium, with made-up answers from the server, before and after the change. The launch page signed out, signed in, launching,
failed and with a key that is not on the list; a brain's Home, Connect, Settings, Advanced, Explorer, Set up and sign-in page.
Each in both looks, Light and Dark, at 320, 390, 700, 820 and 1440 pixels wide. The pictures are not in the repo.

- AC-1: each page has the version for its ground. The sign-in page shows no logo.
- AC-3: the logo has the same box in every pair. Outside the name, 6 of the 280 pairs differ, by 4 to 10 pixels and at most
  2 levels of 255. The page before the change, drawn twice, differs from itself in the same way.
- Contrast of the name's two ends against the ground, lowest first: 5.0 and 10.3 to 1 on Linen's light ground, 4.3 and 10.3 on
  its dark one, 5.1 and 12.0 on Kilim's near-black, 3.9 and 7.9 on its yellow.

## Not checked

- Other browsers than Chromium, and a real phone.
- With forced colours, or printed without backgrounds, the logo keeps its own colours while the ground changes. In Kilim, and
  printed from Dark in Linen, the mark's rows then nearly disappear, as they did before this story.

## How to run

```
node --test deploy/launcher/test/page-look.test.js
node test/brain-bar-and-linen.test.js
node test/brain-look-switch.test.js
```
