# Test Plan — Story 4: Appearance, a narrow window, keyboard and accessibility

**Story:** `engineering-team/stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0003-appearance-narrow-window-keyboard-and-accessibility.md`

## Suite

`test/tapestry-explorer-appearance-a11y.test.js` (stack-free; registered in `test/registry.js`):

- **`AA1` — Light & Dark tokens, WCAG contrast math, 4 Dark changes:** Parses `explorer-tokens.css`, `explorer-own-tokens.css`, and `explorer.css`; checks `>= 4.5:1` text contrast and `>= 3:1` UI edge/focus/line/mark contrast in Light and Dark; verifies white wordmark toggle and `border-color: var(--text-muted)` on all 6 Dark floating surfaces.
- **`AA2` — `1440 px` cap, `760 px` floor, and `< 1024 px` narrow rules:** Verifies `.explorer { min-width: 760px }`, `1280 px` / `24 px` frame, `768 px` prose cap, and `@media (max-width: 1023px)` coverage across host hiding, title/switch stacking, full-width picker & search panel, stacked field lists, single-column Advanced & enum comparisons, and wrapping tabs/context row.
- **`AA3` — Narrow trail folding (`< 1024 px`):** Tests `explorerTrail.fold(items, false, true)` and live `ExplorerPage` rendering under `matchMedia('(max-width: 1023px)')`, confirming steps past 3 fold to first + `"… {n} more"` + last two and expand on click.
- **`AA4` — Single floating surface & `Escape` focus return:** Tests `explorerFloating.js` and rendered mutual exclusion across `GraphPicker`, `SearchBox`, `SeenFromSwitch`, `ExplorerFrame`/`BrainstormUserMenu`, and `LinkInText` hints, plus `Escape` focus return on `SeenFromSwitch`.
- **`AA5` — Wheel focus gating & zero one-key shortcuts:** Confirms `PictureCanvas` and `FitAllPlot` ignore wheel zoom unless focus sits inside the picture scroll region, and scans Explorer JSX for zero single-key shortcuts.
- **`AA6` — Visible input labels, zero placeholders, real/non-nested controls, graphics, landmarks, headings, `AN`/`L` names:** Verifies across source JSX and rendered trees (`P1`–`P15`) zero `placeholder`s, visible `<label>` on every `<input>` (including `ListPanel`), zero `onClick` on non-interactive elements, zero nested links/buttons, one `<main>`, one `<h1>`, unique landmark labels, and non-decorative/hidden graphics.
- **`AA7` — Focus outline, `44 px` targets, non-color marks, and picture table link (`X188`):** Verifies `:focus-visible`, `Mark.jsx` 3-shape markup, and `PictureFoot.jsx` `"Open {table}"` + `X188`.

## Cross-cutting checks

All `test/tapestry-explorer-*.test.js` suites, `test/stack-free-npm-test.test.js`, `npm --prefix ui run build` (0 CSS warnings), `node test/harness-lint.test.js`, and `bash scripts/harness-lint.sh` (0 violations).
