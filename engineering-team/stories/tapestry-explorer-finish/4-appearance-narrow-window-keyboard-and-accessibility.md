# Story 4: Appearance, a narrow window, keyboard and accessibility

**Status:** In Progress
**Created:** 2026-12-13
**Type:** Feature

**Epic:** `tapestry-explorer-finish` (#4), `engineering-team/epics/tapestry-explorer-finish.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 5, queue story 28.
**Depends on:** Stories 1–25 and 27 on `staging` (story 26 deferred per PRD D58).
**PRD:** `product-team/prd/tapestry-explorer.md` §5.20 (appearance, desktop-first & narrow layout), §5.21 (keyboard, focus, and accessibility).
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` (`V1`–`V25`, `B1`, `B3`, `B14`, `B15`, `B22`, `B23`, `B24`, `B34`, `B35`, `P1`–`P15`), `product-team/guides/tapestry-explorer-design-words.md` (`X1`, `X12`, `X17`, `X79`, `X188`, `W3`, `AN1`–`AN11`, `L4`, `L6`–`L8`, `L10`–`L11`, `L13`–`L14`, `L24`–`L25`), and `product-team/guides/tapestry-explorer-style-guide.md`.
**Drawings:** `product-team/guides/tapestry-explorer-wireframes/`: `R3-Marks.dc.html`, `R3-States.dc.html`, `R3-NarrowConcepts.dc.html`, `R3-NarrowRover.dc.html`, `R3-DarkConcepts.dc.html`, `R3-DarkRover.dc.html`, `R3-DarkPhysicsPicture.dc.html`, `R3-DarkPickerOpen.dc.html`, `R3-DarkFailurePart.dc.html`, `R3-DarkTopBarMenu.dc.html`.

## User-facing description

As an instance's owner or admin, I want every Explorer screen to read with full contrast in Light, Dark, and System appearance, hold every control and value cleanly in a window down to `760 px` (`< 1024 px` narrow layout), and operate completely by keyboard and assistive technology.

## Acceptance criteria

1. **Light, Dark, and System appearance.** Choosing `"System"`, `"Light"`, or `"Dark"` in the account menu changes every Explorer screen immediately with identical structure, copy, and states. In Dark, four things change: page tokens take Dark values, picture lines take their Dark stroke, every floating surface (`bs-usermenu-dropdown`, `explorer-picker-panel`, `explorer-search-panel`, `explorer-seen-menu`, `explorer-panel-floating`, `explorer-link-hint`) takes a `1 px` `--text-muted` border instead of a hairline, and the top bar switches to the white wordmark.
2. **WCAG contrast & non-color encoding (`V1`–`V25`).** Text under `24 px` meets `4.5:1` and input edges, mark shapes, focus/selection outlines, and picture lines meet `3:1` in Light and Dark. Only `"Fails"` marks and failure panels are red; the three marks (`"Passes"` filled circle + tint pill, `"Fails"` filled diamond + solid pill, `"Could not be checked"` ring + hollow pill) remain distinct without color.
3. **Desktop `1440 px` & `760 px` floor (`B23`, call 87).** Maximum page width is `1280 px` with `24 px` side padding; tables and pictures span the full content width while prose and field lists cap at `768 px`. Windows narrower than `760 px` hold the narrow layout at `760 px` (`min-width: 760px`) and scroll sideways so nothing is hidden and controls stay `44 px` high.
4. **Narrow layout below `1024 px` (`B23`).** Every narrow rule activates uniformly under `1024 px` (`@media (max-width: 1023px)`): top bar keeps wordmark, `"Explorer"`, role line, and account button while moving the web address into the account menu; context row wraps; trail folds past 3 steps to first step + `"… {n} more"` (`X17`) + last two steps; tabs wrap; `"Seen from"` switch sits on its own row under the title; graph picker and search panel span full content width; floating panels overlay work when `< 640 px` remains; tables scroll sideways inside cards; field lists stack label over value; `"Advanced"` cards stack to one column; pictures keep their controls.
5. **Keyboard, single-floating discipline, focus-gated zoom, and zero motion (`B35`).** Every action has a visible control and no single-key shortcut exists. Tab follows reading order; `Esc` closes any open floating surface (returning focus to its trigger on menus/pickers/switch); only one floating surface is open at a time across GraphPicker, SearchBox, SeenFromSwitch, BrainstormUserMenu, and link-by-key hints. Scroll wheel zooms pictures only while focus sits on or inside the picture scroll region. Zero transitions or animations in Explorer CSS; skeleton bars stand still; Back/Forward follow `B24`.
6. **Real, non-nested `44 px` controls & focus outline (`V18`).** `:focus-visible` shows `2 px` solid `--text-link` outline `2 px` off every control in Light and Dark. Controls are real buttons, links, or inputs, `>= 44 px` high (`>= 48 px` table rows), spaced `>= 8 px` apart in rows, with zero nested links/buttons and `"… holds the same content as a table."` (`X188`) + `"Open {table}"` under each picture.
7. **Visible input labels, accessible names, landmarks, headings, and graphics across `P1`–`P15`.** Every input has a visible `<label>` and zero `placeholder` attribute. Every page has one `<main>`, one `<h1>`, unique landmark `aria-label`s, `AN1`–`AN11` / `L4`–`L25` accessible names where labels repeat, and accessible or hidden graphics across `P1`–`P15` and `B34` states.

## Linked artifacts

- ADR: [`engineering-team/decisions/tapestry-explorer-finish/0003-appearance-narrow-window-keyboard-and-accessibility.md`](../../decisions/tapestry-explorer-finish/0003-appearance-narrow-window-keyboard-and-accessibility.md)
- Test plan: [`engineering-team/stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.test-plan.md`](4-appearance-narrow-window-keyboard-and-accessibility.test-plan.md)
