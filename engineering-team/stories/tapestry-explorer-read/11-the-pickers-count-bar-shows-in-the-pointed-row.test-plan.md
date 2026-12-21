# Test Plan: Story 11 — The graph picker's count bar shows in the row a reader points at

**Story:** `engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md`
**ADR:** none. Architecture was skipped (the story's Open question 1: under Standard strictness a bug with an obvious fix skips it).
**Date:** 2026-12-20

## Coverage map

All four tests are in `test/tapestry-explorer-picker-pointed-bar.test.js`, a stack-free suite. It builds the picker's elements as `ExplorerFrame.jsx` and `GraphPicker.jsx` nest them, from `html` down to a kind's count bar and to the right pane's bars. It runs `explorer.css` over them with a small model of the cascade: it matches selectors (descendant and child combinators, classes, attributes, `:root`) and ranks the matches by specificity, then by order. It resolves the colours in Light and in Dark from `explorer-tokens.css`, laying each translucent ground over the one under it, with AA1's `evalColor` and `collectTokenMap` (exported by `tapestry-explorer-appearance-a11y.test.js` since story 10). Light and Dark differ only in the `html` element's `data-appearance`, so the Dark rules win by their own specificity, as in the browser.

Story 10's suite found its rules by selector shape. This one models the cascade instead, because the picker's rows reach the bar through a class of their own: a rule on `.explorer-picker-count-bar`, on `.explorer-bar`, or through a child combinator all reach the same bar, and the reference (a row nobody points at) comes from the same model as the figure it is compared with.

| Criterion | Test | Level |
|---|---|---|
| AC-1 The bar shows in the pointed-at row | **PP1.** In Light and in Dark, the bar in the pointed-at row must stand apart from the selection tint by at least as much as a bar in a row nobody points at stands apart from what it stands on (the picker's card: the design guide's row 60), within 0.005. The test also checks that the reference figure is at least 1.1, so that the comparison can't pass against a reference nobody can see. **Fails now:** 1.01:1 in Light against 1.13:1, and 1.22:1 in Dark against 1.35:1. | unit (CSS + tokens) |
| AC-2 From a design-system token | **PP2.** In each look, the declaration that wins for the pointed-at row's bar is exactly one `var(--token)`, with no literal. The token is declared in `explorer-tokens.css` (the design system's) and is not one of the Explorer's own tokens in `explorer-own-tokens.css`. **Passes now**, as a guard: the bar's colour today is `--surface-muted`, a design-system token. | unit (CSS + tokens) |
| AC-3 Nothing else changes | **PP3.** A guard, which **passes now** and must still pass after the fix. In each look: (1) a bar in a row nobody points at, and (2) the right pane's medium and short bars, keep `var(--surface-muted)`. (3) The pointed-at row keeps `var(--tone-brand-bg)`, the edge `var(--tone-brand-border)` and the colour `var(--text-body)`; a row nobody points at keeps `transparent`. (4) The picker keeps `var(--surface-card)`, and the left pane, the list of kinds, a kind's list item and the row's count holder keep no ground of their own, so the bar stands on the row's. (5) The bar keeps `width: 24px`, `height: var(--skeleton-h-sm)`, `border-radius: var(--radius-md)` and `display: block` in both rows. (6) A rule that reaches the pointed-at row's bar and not a row nobody points at sets only `background` or `background-color`, under no `@media`, and names no state (hover, focus, disabled), so it changes no size, place or motion and stands whenever the row is pointed at. (7) No rule under `@media` and no rule with a state sets a ground on the picker, a kind's row, its bar or a right-pane bar, since the model reads neither. (8) `ExplorerFrame.jsx` and `GraphPicker.jsx` still draw the elements in the order the suite builds them, the bar with `aria-hidden="true"`, while the picker reads. (9) No rule that reaches anything from the Explorer's root down to a kind's bar or a right-pane bar, in any state and at any width, sets a property from a closed list of those that hide an element or paint over it: `opacity`, `visibility`, `filter`, `backdrop-filter`, a blend mode, a mask, `clip-path`, `content-visibility`, `background-image`, a gradient or image ground, or `display: none` (added after review round 1, finding 2). The list is closed, so other ways to hide the bar pass it; "The model's limits" names them. Story 10's PB1 to PB4, run in the same gate, keep a pressed choice's bar and every bar outside the picker as they are. | unit (CSS + source) |
| AC-4 Seen on staging | Manual check after the merge to staging. See "Manual verification". | manual |
| (guard on PP1's reading) | **PP4.** With every rule that reaches the pointed-at row's bar and not a row nobody points at taken out, the bar takes `.explorer .explorer-bar`'s colour, the tint comes from `.explorer .explorer-picker-kind-active`, and the bar measures 1.01:1 on the tint in Light and 1.22:1 in Dark: the bug the story names, to two places. **Passes now and after the fix.** If the model ever stops reading the cascade as the browser does here, this fails. | unit (CSS + tokens) |

### The model's limits
- **No siblings.** A `+` or `~` compound is taken as present, so such a rule can only reach more elements, never fewer. No rule of that shape touches the picker today.
- **No states.** A pseudo-class other than `:root` does not match when the suite reads colours. PP3 (6) and (7) find every rule with a state that could reach what the suite reads, by matching it as if every state held, and refuse any that sets a ground.
- **No widths.** Rules under `@media` are left out of the reading. PP3 (6) and (7) refuse any that would colour the picker, a kind's row or bar, or a right-pane bar, and PP3 (9) refuses its listed properties under `@media` too. Sizes under `@media`, and a ground under `@media` on the elements between the picker and a row's bar, are not read.
- **`!important`** stops the suite with a message rather than being misread.
- **Inheritance** is not modelled. Every property the suite reads is declared on the element itself.
- **Colours only.** The model reads ground colours, not what hides an element or paints over it. PP3 (9) refuses a closed list of such properties on the picker's elements instead (review round 1, finding 2). Its list leaves these out, and each would pass every PP test while hiding the bar or painting over it in a browser (review round 2, finding 1): an inset `box-shadow` on the bar; `transform: scale(0)`; a `::before` or `::after` overlay, since the model never matches a pseudo-element; `max-width: 0`; `position: relative` with `z-index: -1`; `width: 0` or `display: contents` under `@media`; and a ground on the left pane, the list of kinds, a kind's list item or the row's count holder under `@media` or in a state. The list stays closed on purpose: `box-shadow`, for one, already stands on the picker's own card, so refusing it on every element the suite builds would fail the live stylesheet. A reviewer reads a new rule that reaches the picker for these.
- **Deliberately broad.** PP3 (9) matches every rule as if every state held, so it also refuses a rule that cannot reach the picker's rows in fact, such as `.explorer button:disabled { opacity: 0.5 }`: the picker's kind buttons never carry `disabled` (review round 2, finding 2). Failing too often is the safe direction, as with story 10's PB3 (8). A later story that trips it narrows its own rule's selector so it no longer reaches the picker, or widens PP3 (9) in the same story, and does not read the failure as a regression. Narrow it with a class that none of the elements PP3 builds carries, such as the choice button's: `.explorer .explorer-choice:disabled` passes, since neither `GraphPicker.jsx` nor `ExplorerFrame.jsx` draws a choice (review round 4). A `:not()` does not help: the suite reads every pseudo-class as holding, `:not()` included, so `.explorer button:disabled:not(.explorer-picker-kind)` still fails (review round 3).
- **`@container` and `@layer`** blocks are dropped by the stylesheet reader unread. No Explorer stylesheet sets a `container-type`, and a layered rule loses to an unlayered one.

## Edge cases
Each checked by hand on 2026-12-20, by running the suite against `explorer.css` with one block appended (`fs.readFileSync` intercepted for that file alone; no file written):

- [x] **No fix.** PP1 fails, as in Verification.
- [x] **A token that clears both looks.** `--button-outline` (1.25:1 and 1.36:1) passes all four. So does `--tone-blue-border` (1.27:1 and 1.41:1), since AC-1 sets only a floor.
- [x] **The ledger row's candidates.** `--border-hairline` fails PP1 in Dark (1.22:1), and `--surface-card` fails it in both looks (1.12:1 and 1.11:1).
- [x] **A literal colour.** `#000000` passes PP1 and fails PP2.
- [x] **Dark-only rule.** A rule under `:root[data-appearance="dark"]` alone fails PP1 in Light.
- [x] **Every picker bar recoloured.** `.explorer .explorer-picker-count-bar` alone moves the change to the rows nobody points at: PP3 (1) and PP4 fail.
- [x] **A size slipped in with the colour.** The fix plus `width` fails PP3 (6).
- [x] **The fix under `@media` only** fails PP1 and PP3.
- [x] **The fix written on hover** (`.explorer-picker-kind:hover`) fails PP1 and PP3 (7); a state rule beside a correct fix fails PP3 (7).
- [x] **The tint itself changed** fails PP1, PP3 (3) and PP4.
- [x] **The right pane's bars recoloured** fails PP3 (2).
- [x] **A child-combinator selector** (`.explorer-picker-kind-active > .explorer-picker-kind-meta > .explorer-picker-count-bar`) passes, correctly.
- [x] **The fix written on `.explorer-bar`** (`.explorer .explorer-picker-kind-active .explorer-bar`) passes this suite and fails story 10's PB3 (8), which lets only the base bar's rule and the pressed choice's rule colour a selector ending in `.explorer-bar` or `.explorer-bar-choice`. The ledger row names that path; the story does not widen PB3 (8), so the fix goes on the picker's own class.
- [x] **The bar hidden rather than recoloured** (review round 1, finding 2). With the fix kept, `opacity: 0.1` on the pointed-at row's count holder, a muted `background-image` on every picker bar, or `opacity: 0` on every picker bar passed every PP test before PP3 (9). Each now fails PP3, and so do `visibility: hidden` on a hovered row's count holder, `display: none` on the bars under a narrow-window `@media`, a ground on the count holder, a `filter` on the picker, and `opacity` on a right-pane bar.
- [x] **Translucent tokens.** In Dark the tint is 10% of `rgb(99 102 241)`, laid over the picker's card before measuring; a translucent bar token such as `--button-outline` is laid over the tint.
- [ ] **Not in scope:** a "Whole graph" row pointed at holds no bar (it has no count); a bar after "Try again" is the same element, so the same rule paints it.
- The template's browser-contrast edge case (measure elements, not containers, and wait out transitions) applies to the manual check: measure the bar's `span`, not the button. No Explorer rule has a transition (design call 35).

## Test infrastructure
- Node only, stack-free: no Concept Graph API, no firmware state, no fixtures beyond the committed stylesheets and the two JSX files.
- Registered in `test/registry.js` after `tapestry-explorer-pressed-choice-bar.test.js`.
- **Never run the full `npm test` on the owner's Mac:** the local container is a live instance. Run the suites through a wrapper that puts stubbed `curl` (exit 7) and `docker` (exit 1) first on PATH, sets `BRAINSTORM_CONF_PATH` to a conf whose `NEO4J_URI` is `bolt://127.0.0.1:9`, sets `BRAINSTORM_BASE_URL=http://127.0.0.1:9` and `TAPESTRY_PORT=9`, and unsets `TAPESTRY_CONTAINER` and `TAPESTRY_CONTAINER_PORT`.

## How to run

```
node test/tapestry-explorer-picker-pointed-bar.test.js
```

The scoped gate for this story (each through the wrapper):

- `test/tapestry-explorer-picker-pointed-bar.test.js` (this story)
- `test/tapestry-explorer-pressed-choice-bar.test.js` (story 10; its PB3 (8) bounds where the fix may go)
- `test/tapestry-explorer-appearance-a11y.test.js` (its colour helpers)
- `test/tapestry-explorer-tokens.test.js` (T8: no colour literal in `explorer.css`)
- `test/tapestry-explorer-graph-picker.test.js` (the picker draws four bars while it reads)
- `test/stack-free-npm-test.test.js` through `run()` (G5: every suite file registered)
- every other suite that reads `explorer.css`: `grep -rln "explorer\.css" test/*.test.js`
- `npx vite build` in `ui/`, since neither CI nor the gate builds the UI

## Manual verification (AC-4)
After the merge to staging, on `https://staging.brainstorm.world/explorer`, signed in as an owner or admin. The picker reads the list of graphs the first time it opens on a page. On a tapestry's page the list reads as the page opens, so start from the Concepts page (review round 1, finding 3). To hold that read, wrap `window.fetch` in the tab so that a `graph/list-graphs` request waits until released, then open the picker:

- In Light and then in Dark, the bar shows in the Tapestry row, which the picker opens pointed at. Measure the bar's `span` and the row's `button` with `getComputedStyle(...).backgroundColor` and compare them with a bar in a row nobody points at. The bar should read `rgba(0, 0, 0, 0.1)` in Light and `rgba(255, 255, 255, 0.1)` in Dark, over the tint.
- In Dark the pointed-at row's bar stands from the tint as far as the other bars stand from the card, within rounding, so compare the two side by side: they should look equally plain (review round 1, finding 1).
- The bars in the other rows, and the right pane's three bars, look as before.

## Verification
The new tests fail with the current code. Confirmed on 2026-12-20 at commit `b88d1362a` (branch `fix/explorer-picker-pointed-row-bar`, off staging `9f269e39e`), with this suite and its registry entry added, through the wrapper:

```
tapestry-explorer-read #11: the graph picker's count bar shows in the row a reader points at
  FAIL  PP1: in Light and in Dark, the count bar in the row a reader points at stands apart from the selection tint at least as far as a bar in a row nobody points at stands apart from the picker's card (design guide row 60)
        Error: Light: the count bar in the pointed-at row (var(--surface-muted), from ".explorer .explorer-bar") stands 1.01:1 from the selection tint (var(--tone-brand-bg)); it must stand at least 1.13:1, as a bar in a row nobody points at stands from the picker's card
        Dark: the count bar in the pointed-at row (var(--surface-muted), from ".explorer .explorer-bar") stands 1.22:1 from the selection tint (var(--tone-brand-bg)); it must stand at least 1.35:1, as a bar in a row nobody points at stands from the picker's card
  PASS  PP2: the bar's colour in the pointed-at row is one design-system token from explorer-tokens.css, with no colour literal
  PASS  PP3: nothing else changes: a bar in a row nobody points at, the right pane's bars, the bar's size, the pointed-at row and the picker's card keep their rules, and nothing moves
  PASS  PP4: the pointed-at row's count bar is the case that was broken: before the fix it took the base bar's colour, at 1.01:1 on the tint in Light and 1.22:1 in Dark

tapestry-explorer-picker-pointed-bar: 3 passed, 1 failed
```

PP1 fails for the reason the story names, not from an import or parse error. PP2 to PP4 are guards that pass before and after. The suites beside it pass: `tapestry-explorer-pressed-choice-bar` 4 of 4, `tapestry-explorer-appearance-a11y` 7 of 7, `tapestry-explorer-tokens` 9 of 9, `tapestry-explorer-graph-picker` 3 of 3, `stack-free-npm-test` 6 passed with G2 skipped (it needs the live stack, which the wrapper refuses). No suite reached a stub (`grep -c safebin:` is 0 on every log).

The floors 1.13 and 1.35 are the design guide's row 60 (1.14 and 1.36) measured from the tokens rounded to 8-bit channels, as the browser paints them; story 10's test plan explains the difference. Both sides of PP1's comparison are measured the same way.
