# ADR 0003: Narrow layout (`< 1024 px` / `760 px` floor), single-open floating surfaces, and accessibility audit (`B23`, `B35`)

**Status:** Accepted (the white wordmark in Dark superseded in part by ADR tapestry-explorer-read/0009)
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.md`

## Context

Previous Explorer stories built the frame, tables, pages, search, panels, and three states. A cross-Explorer audit against Story 4 (`B23`, `B35`, `V1`–`V25`, and the accessibility baseline) found five specific implementation gaps:

1. Several narrow-window CSS rules in `explorer.css` used `@media (max-width: 760px)` or `@media (max-width: 520px)` instead of `@media (max-width: 1023px)` (design call 87), `.explorer` lacked a `760 px` `min-width` floor so viewports under `760 px` shrunk content below `712 px`, `.explorer-search-panel` lacked Dark-mode `1px` `--text-muted` edge styling, and `.explorer-title-row` needed explicit column stacking at `< 1024 px`.
2. `explorerTrail.fold` only handled the wide threshold (`> 6` steps -> first 2 + `"… {n} more"` + last 3) and did not apply `B23`'s `< 1024 px` narrow rule (first step + `"… {n} more"` + last 2 steps past 3 steps).
3. Floating popovers (`GraphPicker`, `SearchBox`, `SeenFromSwitch`, `BrainstormUserMenu`, and link-by-key hints) closed on outside `mousedown` and `Escape`, but could remain open simultaneously (e.g., typing into Search after opening GraphPicker via keyboard, or opening SeenFrom via keyboard while Account menu was open), and `SeenFromSwitch` did not restore focus to its trigger on `Escape`.
4. `ListPanel`'s filter input used an `.explorer-sr-only` `<label>` instead of a visible label (`Story 4 AC 7` / design rule 8).
5. No dedicated suite verified WCAG contrast across Light/Dark tokens, narrow CSS/trail behavior, floating mutual exclusion, wheel focus gating, zero `placeholder`/nested controls, or landmark/heading/graphic rules across `P1`–`P15`.

## Decisions

### Decision 1: Unify narrow-window CSS at `< 1024 px` with `760 px` floor & uniform Dark floating borders
- Set `min-width: 760px;` on `.explorer` so windows below `760 px` preserve the `712 px` content width (`24 px` side padding) and scroll sideways.
- Move narrow-window `@media` rules in `ui/src/pages/explorer/explorer.css` (`.explorer-picker-panel` full-width, `.explorer-search-panel` full-width, `.explorer-stored-grid` single column, `.explorer-enum-compare` single column, `.explorer-picture-scroll` padding, `.explorer-title-row` stacking, `.explorer-seen-menu` left alignment) uniformly to `@media (max-width: 1023px)`, anchoring full-width picker/search panels cleanly to `.explorer-context-row { position: relative }`.
- Normalize `.explorer-search-panel` to `1px` `--border-hairline` + `--shadow-lg`, switching `border-color` to `--text-muted` under `:root[data-appearance="dark"] .explorer`, matching every other floating surface.

### Decision 2: Narrow trail folding under `1024 px`
- Extend `fold(items, open, narrow = false)` in `src/lib/explorerTrail.js` with `NARROW_FOLD_PAST = 3`: when `narrow` is `true` and `!open` with more than 3 non-cut steps, fold to `[firstStep, { more: count - 3 }, lastTwoSteps]`.
- Follow `window.matchMedia('(max-width: 1023px)')` live in `ui/src/pages/explorer/useTrail.js` (mirroring `BrainstormUserMenu`) and pass `narrow` into `fold()`.

### Decision 3: Pure-JS floating surface coordinator (`@tapestry/explorerFloating`)
- Add zero-dependency CJS module `src/lib/explorerFloating.js` (`announceFloatingOpen(id)`, `onOtherFloatingOpen(id, close)`), aliased as `@tapestry/explorerFloating` in `ui/vite.config.js`.
- Does not touch `document.documentElement` (preserving token/frame isolation `S4`).
- Wire `GraphPicker`, `SearchBox`, `SeenFromSwitch`, `ExplorerFrame`/`BrainstormUserMenu` (via optional `onMenuOpen` and `closeSignal` props on `BrainstormUserMenu.jsx` with zero new imports), and `WordFields.jsx` (`LinkInText` hints) so opening any floating surface immediately closes any other open floating surface.
- Restore focus to `.explorer-seen-button` on `Escape` inside `SeenFromSwitch.jsx`.

### Decision 4: Visible filter label in `ListPanel.jsx`
- Replace `className="explorer-sr-only"` on `ListPanel`'s filter `<label>` with visible `className="body-small explorer-list-filter-label"`, mapping `source.table` to `WORDS.X79[0..5]` (falling back to `regionLabel`).

### Decision 5: Cross-Explorer verification suite (`test/tapestry-explorer-appearance-a11y.test.js`)
- Add stack-free suite registered in `test/registry.js` testing WCAG `4.5:1` / `3:1` contrast math on `explorer-tokens.css`, Light/Dark floating borders and wordmarks, `< 1024 px` / `760 px` layout & narrow trail folding, floating mutual exclusion + `Escape` focus return, focus-gated wheel zoom, zero `placeholder`/one-key shortcuts/nested controls, visible `<label>` on every `<input>`, and unique landmarks, single `<h1>`, accessible/hidden graphics, and `AN`/`L` naming across `P1`–`P15`.

## Consequences

- Every narrow-window rule switches crisply at `1024 px`, and viewports under `760 px` remain usable via horizontal scroll without hiding any control or value.
- All floating surfaces cooperate cleanly under keyboard and pointer interaction while keeping `BrainstormUserMenu.jsx` standalone outside Explorer.
- All input controls satisfy the visible-label and no-placeholder requirements.
- **Firmware reinstall required?** No.
