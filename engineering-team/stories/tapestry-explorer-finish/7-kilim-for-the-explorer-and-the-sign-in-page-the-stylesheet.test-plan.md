# Test Plan: Story 7 — Kilim for the Explorer and the sign-in page: the stylesheet

**Story:** `engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md`
**Date:** 2026-12-29
**Status:** Waiting for the owners' approval

## Coverage map

All seven tests are in `test/tapestry-explorer-kilim.test.js`. Before implementation, KM1–KM6 fail because `ui/src/skins/kilim.css` and `ui/public/fonts/commissioner-latin.woff2` do not exist yet, while KM7 holds as the pre-wiring guard.

| Criterion | Test | Pre-implementation |
|---|---|---|
| Scoped to `data-skin="1"` | **KM1**: every selector of `kilim.css` starts with `[data-skin="1"]` (inside `@media` too), leak self-check catches bare/comma/media rules, and only `@font-face` and `@media` at-rules appear | Fails |
| Full coverage of Linen's selectors | **KM2**: every selector in `linen.css` has a Kilim counterpart or stands in `LEFT_OUT` with a reason; every extra selector in `kilim.css` stands in `KILIM_OWN` with a reason; no stale entries in either table | Fails |
| Token parity | **KM3**: the same `--tp-*` names are defined for Kilim as for Linen, in Light and in Dark | Fails |
| Exact Explorer mappings | **KM4**: all 13 bare-number Explorer HSL/RGB tokens match the Kilim `--tp-*` hex tokens they stand for, in Light and in Dark | Fails |
| Self-hosted Commissioner font | **KM5**: every `url()` is one of the two instance font files, no external host, both are whole woff2 files listed in `ALWAYS_OPEN` and `ui/public/fonts/README.md`, and `"Commissioner"` appears in no other file under `ui/src` | Fails |
| Readable contrast | **KM6**: 4.5:1 or more for text on every Kilim ground and 3:1 or more for control edges and focus indicators, in Light and in Dark (37 pairs × 2 looks = 74 checks) | Fails |
| Unused in this slice | **KM7**: nothing under `ui/src` or `ui/index.html` imports or references `kilim.css`, and nothing outside `kilim.css` mentions `data-skin="1"` or `kilim` (removed by the slice that wires it) | Holds |

## Changed tests
- **`test/read-access-gate.test.js` and `test/fixtures/read-access/always-open.json`**: list `commissioner-latin.woff2` among the font files a private brain serves before sign-in.
- **`test/tapestry-explorer-linen.test.js`**: two one-line updates in LN2 and LN6 so `ui/src/skins/kilim.css` may share `"Red Hat Mono"` with Linen (while keeping `"Instrument Sans"` exclusive to Linen) and may hold `[data-skin="1"]` CSS rules (while keeping `ui/src/skins/skin.js` as the only script that touches `data-skin`).

## Not covered
- Visual appearance in a browser (deferred until this draft is drawn and checked in Chromium).
- A running instance.
- A screen reader.

## How to run

```
node test/tapestry-explorer-kilim.test.js
```
