# Test Plan: Story 13 — Set up in two columns, and on a phone

**Story:** [13-set-up-in-two-columns-and-on-a-phone.md](./13-set-up-in-two-columns-and-on-a-phone.md)
**ADR:** [0008-setup-arrangement-and-per-page-width-floor.md](../../decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md)

## Automated tests

### `test/tapestry-explorer-setup.test.js` (keeping existing `J1-a` through `J1-k` unchanged)

| ID | Covers | Check |
|---|---|---|
| S1 | AC7 | Mounting `SetupPage` in reading, read failed, starting, graph holds something, setup not for this instance, and open steps always renders `.explorer-setup` with `data-explorer-phone` and one `<h1>`. |
| S2 | AC1, AC5 | `.explorer-setup-side` holds `h1`, intro, and (when `!mayInstall && data.on`) `ownerOnly`. `.explorer-setup-main` holds `.explorer-setup-steps` and (only when `packs.length > 0`) `.explorer-setup-packs-section`, with no `Card` wrapper. |
| S3 | AC3 | Running steps at 8% and 92% render no `.explorer-setup-track` or `.explorer-setup-fill`, show percentage and phase words, mark `.explorer-setup-flip` `aria-hidden="true"` without headings, buttons, or progressbars, and render one `role="progressbar"` with complete ARIA attributes. |
| S4 | AC4 | Failed step, lost answer, unread after install, installed with error, and failed pack place their `.explorer-failure` / alert as a sibling after `.explorer-setup-step` inside the same `<li>`, never inside `.explorer-setup-step`. Failed non-installed step shows no Install button inside `.explorer-setup-step`. |
| S5 | AC6, AC10 | Part-done foundation (`Finish installing`), unconfigured note, starting waiting bars, other/off notice lines, non-owner disabled buttons, and exact word provenance from `SETUP`, `WORDS.X33`, and `SHOW_DETAILS`. |
| S6 | AC2 | Pure `setupDrawing` in `SetupLoom.jsx` for skin `1`, skin `2`, and `null`: open (no thread, dashed outline), installing (thread through done and running, progress fill), failed (thread stops after done step), non-sequential packs (thread passes behind earlier ready pack and over done pack, stopping there), lane clearance >= 6 px in both looks at wide and narrow lanes, and empty return for `null` skin or no rows. |
| S7 | AC1, AC3, AC7, AC8, AC11 | CSS checks across `explorer.css`, `kilim.css`, `linen.css`, `kilim-brain.css`, and `linen-brain.css`: two columns stacking at 1300 px, step faces stacking at 860 px, phone sizes under 700 px (`28px` title, `20px` section/step headings, `>= 44px` buttons), zero animation/transition on `.explorer-setup*`, forced-colors hides `.explorer-setup-loom` and `.explorer-setup-flip`, Kilim `.explorer-failure-detail` reads on `--tp-fail` with `--tp-on-fail`, and narrow brain top-bar rules cover `.explorer:has([data-explorer-phone])`. |
| S8 | AC11 | Pressing `Install Firmware` preserves focus on Firmware's step element while running and moves focus to Firmware's alert container on a lost-answer failure. |

### `test/tapestry-explorer-appearance-a11y.test.js`

| ID | Covers | Check |
|---|---|---|
| AA8 | AC7 | `.explorer` keeps `min-width: 760px`, `.explorer:has([data-explorer-phone])` declares `min-width: 0`, only `SetupPage.jsx` carries `data-explorer-phone`, and zero `@media (max-width: 760px)` rules exist in `explorer.css`. |

### Existing suites kept green

- `test/tapestry-explorer-kilim.test.js` (`KM1`–`KM17`, updating only Set up entries in `KILIM_OWN`)
- `test/tapestry-explorer-linen.test.js` (`LN1`–`LN8`)
- `test/brain-bar-and-linen.test.js` (`BB1`–`BB13`)
- `test/brain-pages-kilim.test.js` (`KB1`–`KB11`)
- `test/brain-home.test.js`, `test/brain-threads.test.js`, `test/tapestry-explorer-tokens.test.js`, `test/tapestry-explorer-page.test.js`
- `npm --prefix ui run build`
- `bash scripts/harness-lint.sh`
- Full `npm test`

## Browser checks (Chromium, offline stand-in answers)

1. Pictures in Kilim and Linen, Light and Dark, at 320, 390, 700, 820, 860, 861, 1300, 1301, and 1440 px across: just opened, firmware installing, foundation installing (8% and 92%), step failed (2-line and 12-line server text), lost answer, installed with error, ready with 0/1/6 packs, pack installing, pack failed, not owner (3 and 4 bar links), database starting, read failed with details open, part-done foundation, graph already holds something, setup not for this instance, unconfigured source, long pack name/sentence, seven-figure node count, non-Latin scripts, and 200% zoom.
2. Sideways scroll check at 320, 390, and 700 px (`scrollWidth <= clientWidth`).
3. Text overlap and bar/window clipping check (zero faults outside `aria-hidden` and screen-reader-only nodes).
4. Size check at 390 px: `h1` 28 px, section `h2` 20 px, every visible button >= 44 px tall.
5. Pixel-by-pixel before/after diff on Concepts and one concept at 390 px (confirming 760 px floor still holds) and 1440 px, and on Home, Connect, Settings, and sign-in at 320, 390, and 1440 px, in both looks, Light and Dark.
6. `axe-core` violation and incomplete counts before vs after on every pictured page.
7. Keyboard Tab order in each state and `document.activeElement` after step state transitions.
