# Test Plan: Story 1 — The trust lens on the graph picture

**Story:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md`
**ADR:** `engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md` (with Amendment 1)
**Date:** 2026-12-23, updated after the review the same day
**Approved:** by the owner, 2026-12-23, with "Approve and open the PR", the changes to LR5 and LR6 included. Written
after the build.

## Coverage map

Two suites, both stack-free: the pure module (TL, `test/explorer-trust-lens-lib.test.js`, 8 tests) and the drawn picture
(LR, `test/explorer-trust-lens.test.js`, 17 tests, rendered through `test/helpers/jsxRender.js` with a fetch stand-in).

| Criterion | Pure module | Drawn picture |
|---|---|---|
| AC-1, off on every visit, no extra read | | LR1, LR8 |
| AC-2, one owner read, five bands | TL1 | LR2 |
| AC-3, not scored is never not trusted; only-trusted reachable but unusable, reason tied to it | TL2, TL3, TL5 | LR5 |
| AC-4, legend with counts, whose point of view | | LR3 |
| AC-5, only trusted hides concepts, lines and joins; no thread cut partway; selection dropped | TL4, TL8 | LR4, LR8, LR14 |
| AC-6, not by colour alone: words on concept cards, none on supersets; selected look kept | TL6 (the words) | LR2, LR11, LR15 |
| AC-7, nothing shaded while reading, after a failure or a refusal, or from a last read | | LR6, LR10, LR12, LR16, LR17 |
| AC-8, the tapestry picture | | LR7 (starting fresh on another tapestry is a `key` in PicturePage.jsx, read, not tested) |
| AC-9, Fit all keeps the shading and counts what it shows | | LR9, LR13 |
| ADR, no literal pubkey, pure CJS | TL7 | |

The edge patterns, colours and contrast (AC-6, AC-9) are CSS, which these suites can't see. They were checked in a real
browser (below) and by computing their contrast from the tokens in `explorer-tokens.css`:

| | Light | Dark |
|---|---|---|
| Band edges against the card (3:1 needed) | own 7.9, trusted 5.48, not trusted 6.47, not scored 4.74 | 8.6 to 11.25 |
| Band words on their card's ground (4.5:1 needed) | own 7.90, trusted 5.21, not trusted 5.91, not scored 4.74, no author 5.00 | own 8.60, trusted 9.67, not trusted 8.27, not scored 8.80, no author 6.69 |
| Role caption on the card, the emerald tint, the red tint | 5.00, 4.74, 4.57 | 6.69, 5.75, 6.13 |

No author has no coloured edge by design: its mark is the lack of one, and its words.

**Tests changed after the review.** LR5 now expects `aria-disabled` and a tied reason instead of `disabled` and a tooltip.
LR6 now expects no card shaded and no band listed after a failed read; before, it allowed "Not scored yet". New: LR10 to
LR17 and TL8.

**Existing suites that change.** None. `tapestry-explorer-picture`, `tapestry-explorer-headers-picture`,
`tapestry-explorer-concept-pictures`, `concept-graphical-view`, `word-atoms` and `word-atoms-lib` pass unchanged.

## Edge cases

- [x] An owner read that answers `scored: null` counts as not scored (TL2).
- [x] An authorless concept stays under only-trusted; what can't be judged is not hidden (TL4).
- [x] Turning the lens off clears only-trusted, and turning it on again does not bring it back (LR8).
- [x] A join goes only when a concept at either end is hidden (TL4).
- [x] A chain of supersets through a hidden concept loses both its lines, and none is made up (TL8).
- [x] A refused owner read (403) ends as a failure, not reading for ever (LR12).
- [x] Turned off and on again, the lens reads afresh and shows nothing from the last read or its failure (LR16, LR17).

## Test infrastructure

- Node's own runner through `node test/test.js`; both suites are in `test/registry.js`.
- No stack, no firmware, no Neo4j. Fixtures are made-up concepts with three made-up authors.
- Seen in a real browser (Chromium, the built UI, reads answered by a stand-in) at 1440 and 390 px, light and dark,
  scored and not scored, reading size and Fit all, before and after the review's fixes.

## How to run

```
npm test
```
