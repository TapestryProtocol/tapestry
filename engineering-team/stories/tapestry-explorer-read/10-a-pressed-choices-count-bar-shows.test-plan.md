# Test Plan: Story 10 — A pressed choice's count bar shows while its count reads

**Story:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md`
**ADR:** none. Architecture was skipped (the story's Open question 1: under Standard strictness a bug with an obvious fix skips it).
**Date:** 2026-12-20

## Coverage map

All four tests are in `test/tapestry-explorer-pressed-choice-bar.test.js`, a stack-free suite that reads the Explorer's stylesheets and resolves their colours in Light and in Dark from `explorer-tokens.css`, the way AA1 in `test/tapestry-explorer-appearance-a11y.test.js` does. It reuses AA1's `evalColor` and `collectTokenMap`, which that suite now exports as `helpers`.

| Criterion | Test | Level |
|---|---|---|
| AC-1 The bar shows in a pressed choice | **PB1.** In Light and in Dark, the bar in a pressed choice must stand apart from the pressed choice's ground by at least as much as an unpressed choice's bar stands apart from the card (the design guide's row 60), within 0.005. The test also checks that the reference figure is at least 1.1, so that the comparison can't pass against a reference nobody can see. **Fails now:** 1.00:1 in both looks. | unit (CSS + tokens) |
| AC-2 From a design-system token | **PB2.** In each look, the colour the bar takes in a pressed choice is exactly one `var(--token)`, with no literal. The token is declared in `explorer-tokens.css` (the design system's) and is not one of the Explorer's own tokens in `explorer-own-tokens.css`. **Passes now**, as a guard: the bar's colour today is `--surface-muted`, a design-system token. | unit (CSS + tokens) |
| AC-3 Nothing else changes | **PB3.** A guard, which **passes now** and must still pass after the fix. (1) The base bar keeps `background: var(--surface-muted)`, `height: var(--skeleton-h)` and `border-radius: var(--radius-md)`. (2) The choice bar keeps `width: 24px` and `height: var(--skeleton-h-sm)`. (3) The pressed choice keeps its ground, edge, colour and weight. (4) Any rule that reaches the bar in a pressed choice sets only `background` or `background-color`, sits under no `@media`, and so changes no size, place or motion. (5) No other rule reaches a bar through a choice. (6) The two "cannot use now" choice rules set no ground of their own. (7) Both buttons that draw the bar (`ChoiceButton` in `ExplorerTable.jsx`, `LabelButton` in `NodesTable.jsx`) still draw it with `aria-hidden="true"`. (8) An unpressed choice's bar keeps `--surface-muted`: in either look and at any width, the only rules that set a ground on a selector ending in `.explorer-bar` or `.explorer-bar-choice` are `.explorer .explorer-bar` itself and the pressed choice's rule (added after review round 1, finding 2). | unit (CSS + source) |
| AC-4 Seen on staging | Manual check after the merge to staging. See "Manual verification". | manual |
| (guard on PB1's reading) | **PB4.** With every rule that reaches the bar in a pressed choice taken out, the reading falls back to `.explorer .explorer-bar`, and the bar measures under 1.01:1 against the pressed ground in both looks: the bug the story names. **Passes now and after the fix.** If PB1's way of finding rules ever stops modelling the cascade, this fails. | unit (CSS + tokens) |

### How PB1 and PB2 find the bar's colour
A rule *reaches the bar in a pressed choice* when its last compound selector names `.explorer-bar` or `.explorer-bar-choice`, and a compound before it names `.explorer-choice[aria-pressed="true"]`. In Light the test reads plain `.explorer` rules, and in Dark it reads those plus the rules under `:root[data-appearance="dark"]`, the Dark ones winning because they are more specific. Within each group the last matching `background` or `background-color` wins. If no rule reaches the bar, it takes `.explorer .explorer-bar`'s colour, as the cascade does. Rules under `@media` are left out, and PB3 (4) bars them from reaching the bar.

## Edge cases
- [x] **Dark-only rule.** A rule under `:root[data-appearance="dark"]` alone mends Dark only. PB1 still fails in Light (checked by hand on 2026-12-20).
- [x] **A literal colour.** `background: #ffffff` would pass PB1 and fail PB2 (checked by hand).
- [x] **A token that fails in one look.** `--border-hairline` would fail PB1 in Dark at 1.00:1, since the hairline and the muted ground are the same colour there (checked by hand).
- [x] **A size slipped in with the colour.** A pressed-bar rule that also sets `width` fails PB3 (checked by hand).
- [x] **The bug moved to the unpressed choice.** A ground set on `.explorer .explorer-bar-choice` alone, on `.explorer .explorer-bar` under the Dark prefix, or on `.explorer .explorer-bar-choice` under a narrow-window `@media` fails PB3 (8) (checked by hand after review round 1, finding 2; the Dark one fails PB1 and PB4 too). Before PB3 (8), the first passed every PB test.
- [x] **Translucent token.** `evalColor` lays a translucent colour over the pressed choice's ground before measuring, so a token such as `--elevate-2` would be measured as it is seen.
- [x] **A pressed choice a reader cannot use now.** It keeps the pressed ground, since neither `:disabled` nor `[aria-disabled="true"]` sets a ground (PB3 (6)). So the figure PB1 checks holds there too.
- [ ] **Not in scope:** the graph picker's pointed-at row (`GraphPicker.jsx:143`), where the same bar sits on the selection tint. The story leaves it out. Nothing here reaches it: PB3 (5) refuses a rule that reaches a bar through any choice except the pressed one, and the picker's row is not a choice.
- The template's browser-contrast edge case (measure elements, not containers, and wait out transitions) applies to the manual check: measure the bar's `span`, not the button. No Explorer rule has a transition (design call 35).

## Test infrastructure
- Node only, stack-free: no Concept Graph API, no firmware state, no fixtures beyond the committed stylesheets and the two JSX files.
- Registered in `test/registry.js` after `tapestry-explorer-top-bar.test.js`.
- **Never run the full `npm test` on the owner's Mac:** the local container is a live instance. Run the suites through a wrapper that puts stubbed `curl` (exit 7) and `docker` (exit 1) first on PATH, sets `BRAINSTORM_CONF_PATH` to a conf whose `NEO4J_URI` is `bolt://127.0.0.1:9`, sets `BRAINSTORM_BASE_URL=http://127.0.0.1:9` and `TAPESTRY_PORT=9`, and unsets `TAPESTRY_CONTAINER` and `TAPESTRY_CONTAINER_PORT`.

## How to run

```
node test/tapestry-explorer-pressed-choice-bar.test.js
```

The scoped gate for this story (each through the wrapper):

- `test/tapestry-explorer-pressed-choice-bar.test.js` (this story)
- `test/tapestry-explorer-appearance-a11y.test.js` (now exports its colour helpers)
- `test/tapestry-explorer-tokens.test.js` (T8: no colour literal in `explorer.css`)
- `test/stack-free-npm-test.test.js` through `run()` (G5: every suite file registered)
- every other suite that reads `explorer.css`: `grep -rln "explorer\.css" test/*.test.js`
- `npx vite build` in `ui/`, since neither CI nor the gate builds the UI

## Manual verification (AC-4)
After the merge to staging, on `https://staging.brainstorm.world/explorer`, signed in as an owner or admin. The Nodes tab counts slowly on staging's graph. To hold a count, wrap `window.fetch` in the tab so that a `graph/list-nodes` count request waits until released. Then press "All" (or a label button) so that it is pressed while its count reads:

- In Light and then in Dark, the bar shows inside the pressed choice. Measure the bar's `span` and the button with `getComputedStyle(...).backgroundColor`: they must differ. The pressed ground is rgb(240, 241, 239) in Light and rgb(42, 52, 65) in Dark; if the bar takes `--surface-card`, as the Implementer is expected to choose, it reads rgb(255, 255, 255) and about rgb(21, 28, 41).
- An unpressed choice's bar looks as before.

## Verification
The new tests fail with the current code. Confirmed on 2026-12-20 at commit `bf0a46449` (branch `fix/explorer-pressed-choice-bar`, off staging `57dbb69c2`), through the wrapper:

```
tapestry-explorer-read #10: a pressed choice's count bar shows while its count reads
  FAIL  PB1: in Light and in Dark, the count bar in a pressed choice stands apart from the choice's ground at least as far as an unpressed choice's bar stands apart from the card (design guide row 60)
        Error: Light: the bar in a pressed choice (var(--surface-muted), from ".explorer .explorer-bar") stands 1.00:1 from the pressed choice's ground (var(--surface-muted)); it must stand at least 1.13:1, as an unpressed choice's bar stands from the card
        Dark: the bar in a pressed choice (var(--surface-muted), from ".explorer .explorer-bar") stands 1.00:1 from the pressed choice's ground (var(--surface-muted)); it must stand at least 1.35:1, as an unpressed choice's bar stands from the card
  PASS  PB2: the bar's colour in a pressed choice is one design-system token from explorer-tokens.css, with no colour literal
  PASS  PB3: nothing else changes: an unpressed bar, every other bar, the bar's size and the pressed choice keep their rules, and nothing moves
  PASS  PB4: the pressed choice's count bar is the case that was broken: before the fix its colour equalled the pressed ground in both looks

tapestry-explorer-pressed-choice-bar: 3 passed, 1 failed
```

PB1 fails for the reason the story names, 1.00:1 in both looks, not from an import or parse error. PB2 to PB4 are guards that pass before and after. The suites touched beside it pass: `tapestry-explorer-appearance-a11y` 7 of 7, `tapestry-explorer-tokens` 9 of 9, `stack-free-npm-test` 6 passed with G2 skipped (it needs the live stack, which the wrapper refuses). No suite reached a stub (`grep -c safebin:` is 0 on every log).

The figures 1.13 and 1.35 are the design guide's row 60 measured another way. The suite rounds the tokens' HSL values to 8-bit channels, as the browser paints them, and those channels are the guide's own hex values (`#f0f1ef` on `#ffffff`, `#2a3441` on `#151c29`). The guide's 1.14 and 1.36 come from the unrounded HSL. PB1 measures both sides of its comparison the same way, so the difference does not touch it (review round 1, finding 1).
