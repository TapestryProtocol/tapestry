# Test Plan: Story 7 — Kilim for the Explorer and the sign-in page: the stylesheet

**Story:** `engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md`
**Date:** 2026-12-29
**Status:** Waiting for the owners' approval

## Coverage map

All seventeen tests are in `test/tapestry-explorer-kilim.test.js`. Before implementation, KM1–KM6 failed because `ui/src/skins/kilim.css` and `ui/public/fonts/commissioner-latin.woff2` did not exist yet, while KM7 holds as the pre-wiring guard. KM8–KM17 were added after the stylesheet was first drawn in a browser, and each failed against the earlier stylesheet before its fix was applied.

| Criterion | Test | Pre-implementation |
|---|---|---|
| Scoped to `data-skin="1"` | **KM1**: every selector of `kilim.css` starts with `[data-skin="1"]` (inside `@media` too), leak self-check catches bare/comma/media rules, and only `@font-face` and `@media` at-rules appear | Fails |
| Full coverage of Linen's selectors | **KM2**: every selector in `linen.css` has a Kilim counterpart or stands in `LEFT_OUT` with a reason; every extra selector in `kilim.css` stands in `KILIM_OWN` with a reason; no stale entries in either table | Fails |
| Token parity | **KM3**: the same `--tp-*` names are defined for Kilim as for Linen, in Light and in Dark | Fails |
| Exact Explorer mappings | **KM4**: all 13 bare-number Explorer HSL/RGB tokens match the Kilim `--tp-*` hex tokens they stand for, in Light and in Dark | Fails |
| Self-hosted Commissioner font | **KM5**: every `url()` is one of the two instance font files, no external host, both are whole woff2 files listed in `ALWAYS_OPEN` and `ui/public/fonts/README.md`, and `"Commissioner"` appears in no other file under `ui/src` | Fails |
| Readable contrast | **KM6**: 4.5:1 or more for text on every Kilim ground and 3:1 or more for control edges and focus indicators, in Light and in Dark (37 pairs × 2 looks = 74 checks) | Fails |
| Unused in this slice | **KM7** held that nothing imported `kilim.css`. Since `brain-home` 4 it holds that the two files that bring `linen.css` bring `kilim.css` right after it, and that only the files of the look name Kilim | Holds |
| Block tone and role tokens | **KM8**: every `--tone-*`, `--text-*`, and `--foreground` token read by Explorer stylesheets resolves to at least 4.5:1 for words and 3:1 for edges/icons inside every inverted block and failure panel in Light and Dark; marks follow `--tone-red-text` and `--text-muted` | Fails (added after browser draw) |
| State-vs-rest specificity | **KM9**: every state-filled element beats rest colour rules by specificity and source order without `!important` (including `.explorer-picker-kind-active` and `.explorer-chooser-row-current`) and keeps at least 4.5:1 contrast in Light and Dark | Fails (added after browser draw) |
| Focus rings against surroundings | **KM10**: every `:focus-visible` and `[aria-expanded="true"]` outline rule is mapped to the surface(s) it stands on and keeps at least 3:1 contrast in Light and Dark, including the preview panel's current tab, current page tab, pressed choice, and open account button | Fails (added after browser draw) |
| Unified disabled look | **KM11**: disabled boxed controls share one visible, quiet look (at least 3:1 edge or fill against card and ground, 4.5:1 words against fill) in Light and Dark, and match Set up's real mounted `variant="outline"` disabled button markup | Fails (added after browser draw) |
| Single sign-in error frame | **KM12**: opening `LoginErrorModal` over the sign-in page hides the sign-in card only above `styles.css`'s `600px` bottom-sheet width | Fails (added after browser draw) |
| Capped bold weight | **KM13**: `strong` and `b` inside `.explorer`, `.bsp-page`, and `.bs-login-error-modal` set an explicit weight between 601 and the heaviest weight `kilim.css` sets by name (`760`) | Fails (added after browser draw) |
| Sort baseline, card room, and left edge | **KM14**: sortable table header controls keep symmetric top and bottom borders (`3px`), and `.explorer-picture-node` and tinted cards keep `1px` vertical borders, `3px` left border when untrusted, and `box-shadow` layers that never paint left of the border box while covering top, right, bottom, and both right corners to `3px` | Fails (added after browser draw) |
| No off-token colours, readable samples, square radii | **KM15**: `kilim.css` sets no `--line` and no literal colours outside token rules; raw whole-picture line colours read at least 3:1 against the surface behind each pressed chip sample in Light and Dark; and every non-zero `border-radius` in Explorer stylesheets is either squared to `0` or listed in `RADIUS_LEFT_OUT` with a reason | Fails (added after browser draw) |
| Filled elements under the pointer | **KM16**: 21 elements that a state fills (a pressed choice, a current tab, a selected row and so on) keep the fill, words and border they have at rest under the pointer, held down and focused by keyboard. They and 27 more controls, with the words and links inside them, read at 4.5:1 or more in each of those states, in Light and in Dark (856 checks). `styles.css` and the Explorer's own stylesheets take part in working out which rule wins, and a filled state in `kilim.css` that no line of the test draws fails it | Fails: 52 checks under 4.5:1 (added after browser draw) |
| Line-kind chips stay where they are | **KM17**: the line sample in a whole-picture chip has the same box pressed and not pressed, in Light and in Dark, so pressing a chip does not move the row | Fails in Dark (added after browser draw) |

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
