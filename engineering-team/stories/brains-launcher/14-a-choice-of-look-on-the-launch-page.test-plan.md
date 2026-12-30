# Test Plan: Story 14: A choice of look on the launch page

**Story:** `engineering-team/stories/brains-launcher/14-a-choice-of-look-on-the-launch-page.md`
**ADR:** `engineering-team/decisions/brains-launcher/0004-look-choice-and-first-paint-on-the-launch-page.md`
**Date:** 2026-12-29
**Status:** Draft, awaiting the owner's approval

## Coverage map

The new tests are in `deploy/launcher/test/page-look.test.js`. They run against the real `index.html`, `page.css`,
`page.js`, and `lib/http.js` through `page-stand-in.js`.

| Criterion | Test name |
|---|---|
| AC-1 | #14 AC-1: with nothing stored, the page defaults to Linen and writes nothing |
| AC-1 | #14 AC-1: Look, Linen and Kilim are the only new words on the page |
| AC-2 | #14 AC-2: each valid stored value opens in that look |
| AC-2 | #14 AC-2: any wrong stored value falls back to Linen |
| AC-2 | #14 AC-2: blocked storage falls back to Linen and still switches on screen |
| AC-2, AC-5 | #14 AC-2: switching looks sends no network request and asks for no signature |
| AC-3 | #14 AC-3: first-paint script runs before page.js and sets data-skin under the existing CSP |
| AC-3 | #14 AC-3: inline script after footer syncs aria-checked and tabindex before page.js runs |
| AC-3 | #14 AC-3: the choice that is on is drawn from data-skin on the root, never from aria-checked |
| AC-4 | #14 AC-4: the control is a labelled radio group in the footer in every page state |
| AC-4 | #14 AC-4: arrow keys move between Linen and Kilim and ignore unrelated keys |
| AC-4 | #14 AC-4: arrow handler ignores Alt, Ctrl, Meta and Shift shortcuts |
| AC-4 | #14 AC-4: styles use existing skin tokens and meet the 40px and 44px height rules |
| AC-4 | #14 AC-4: fixed bottom messages add clearance under footer while visible and none when cleared |
| AC-4 | #14 AC-4: flex-column body keeps footer at window bottom on short pages without moving content above it |
| AC-5 | #14 AC-5: choosing a look updates data-skin, storage and the drawing immediately |
| AC-5 | #14 AC-5: switching look scrolls to keep the control at the same viewport top |
| AC-5 | #14 AC-5: switching warms and waits for the target look font before changing data-skin, with bounded wait and fonts.ready redraw |
| AC-5, AC-7 | #14 AC-5: a choice is stored at the press, before the wait for the font, and the last one wins |
| AC-5 | #14 AC-5: switching keeps the list, open details, log scroll, typed name, open question and focus |
| AC-6 | the tests of stories 11, 12 and 13, unchanged |
| AC-7 | #14 AC-7: choosing a look writes the tapestry_look cookie with exact value and attributes |
| AC-7 | #14 AC-7: on load, writes cookie only when localStorage holds a valid value |
| AC-7 | #14 AC-7: cookie Domain and Secure attributes match host and protocol |
| AC-7 | #14 AC-7: a throwing document.cookie setter fails silently on load and on switch |

## Checked in a browser

The stand-in has no layout or pixel rendering, so these must be checked in a browser:

- AC-3: zero flash of Linen on hard reload when `tapestry_look` is `kilim`, and no frame with Linen marked as on, also
  when `page.css` arrives late.
- AC-7: the cookie is written on the launch page's host and can be read on a name under it.
- AC-4: visual appearance, contrast, and focus rings in both skins in light and dark, at 320, 390, 700, 820, and 1440px
  wide and at 200% zoom; one line with no sideways scroll at 320px; real rendered heights of 40px (desktop) and 44px
  (narrow).
- AC-5: drawing refresh after `Commissioner` finishes loading on the first switch to Kilim.

## Not checked

Browsers other than Chromium and real mobile hardware.

## How to run

```
cd deploy/launcher && npm test
```

## Verification

All 12 tests in `deploy/launcher/test/page-look.test.js` failed before implementation on 2026-12-29 at commit `17882ccef`:

```
ℹ tests 12
ℹ pass 0
ℹ fail 12
```

(Each failed because the footer, `#look` / `#look-linen` / `#look-kilim`, inline `<head>` script, `.look*` styles, and look-switching handlers were not yet present.)

Six further tests were added before fixing scroll anchoring, first-paint choice attributes, fixed-message footer clearance, short-page footer placement, target-font warming and bounded waiting, and modifier-key arrow shortcuts. Before those fixes, all six failed (`tests 18, pass 12, fail 6`).

Four cookie tests (AC-7) were added before implementing `writeLookCookie`. Before implementation, the three cookie-write assertions failed (`tests 22, pass 19, fail 3`), while the throwing-setter guard passed until writes were added.

Two tests were added before drawing the choice that is on from `data-skin` and storing the choice before the font wait, and the style test (AC-4) was changed to expect the first. Before those changes, all three failed (`tests 24, pass 21, fail 3`).
