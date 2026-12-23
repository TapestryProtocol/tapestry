# Test Plan: Story 1 — The trust lens on the graph picture

**Story:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md`
**ADR:** `engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md`
**Date:** 2026-12-23
**Approved:** not yet. Drafted after the build, for the owner's approval before a merge.

## Coverage map

Two suites, both stack-free: the pure module (TL, `test/explorer-trust-lens-lib.test.js`) and the drawn picture (LR,
`test/explorer-trust-lens.test.js`, rendered through `test/helpers/jsxRender.js` with a fetch stand-in).

| Criterion | Pure module | Drawn picture |
|---|---|---|
| AC-1, off on every visit, no extra read | | LR1 |
| AC-2, one owner read, five bands | TL1 | LR2 |
| AC-3, not scored is never below the cutoff | TL2, TL3, TL5 | LR5 |
| AC-4, legend with counts, whose point of view | TL6 | LR3 |
| AC-5, only trusted hides cards, lines and joins | TL4 | LR4, LR8 |
| AC-6, band in the accessible name and the look | TL6 | LR2 |
| AC-7, a failed owner read leaves the picture | | LR6 |
| AC-8, the tapestry picture | | LR7 |
| AC-9, Fit all keeps the shading | | LR9 |
| ADR, no literal pubkey, pure CJS | TL7 | |

**Existing tests that change.** None. `tapestry-explorer-picture`, `tapestry-explorer-headers-picture`,
`tapestry-explorer-concept-pictures` and `concept-graphical-view` pass unchanged with the lens off.

## Edge cases

- [x] An owner read that answers `scored: null` counts as not scored (TL2).
- [x] An authorless concept stays in "only trusted"; what can't be judged is not hidden (TL4).
- [x] Turning the lens off clears "only trusted", and turning it on again does not bring it back (LR8).
- [x] A join is hidden only when a concept at either end is hidden (TL4).
- [x] Fit all: a matched or selected mark keeps its own look over the band (LR9 checks the band; the look is CSS).

## Test infrastructure

- Node's own runner through `node test/test.js`; both suites are in `test/registry.js`.
- No stack, no firmware, no Neo4j. Fixtures are made-up concepts with three made-up authors.
- Seen once in a real browser (Chromium, the built UI, reads answered by a stand-in), at 1440 and 390 px, light and dark,
  scored and not scored, reading size and Fit all.

## How to run

```
npm test
```
