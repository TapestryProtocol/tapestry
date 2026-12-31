# Test Plan: Story 23, Form for several-choice controls

**Story:** `engineering-team/stories/tapestry-explorer-finish/23-several-choice-controls.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md`
**Date:** 2026-12-31
**Status:** Proposed, waiting for the owners' approval

## Coverage map

The LC tests are in `test/tapestry-explorer-lists-and-choices.test.js`. Each test is written before the code it covers and confirmed to fail first.

| Criterion | Test | What it checks |
|---|---|---|
| AC1, AC7 | LC11 | Controls 1 & 2 (Concept and Word Relationships types): `explorer-several` on container, button classes & words unchanged, pressing one leaves siblings unchanged |
| AC1, AC7 | LC12 | Controls 3 & 4 (whole-graph and tapestry Nodes labels): `explorer-several` on label containers only (not on whole-graph mark choices), exact button class `"explorer-choice body-small"`, 0-count disabled preserved, pressing one leaves siblings unchanged |
| AC1, AC4, AC7 | LC13 | Control 5 (Graphical View line kinds): `explorer-several` on `.explorer-whole-kinds`, no `text-decoration: line-through` in `explorer-graphical.css`, faded sample kept, `--tp-wash` unpressed ground in Kilim, pressing one leaves siblings unchanged |
| AC1, AC5, AC7 | LC14 | Control 6 (PictureFoot relationship types on graph and headers pictures): heading precedes `span.explorer-choices.explorer-several`, `.explorer-picture-types` stacks vertically, pressing one leaves siblings unchanged |
| AC1, AC6, AC7 | LC15 | Control 7 (TrustLens): `explorer-several` on `.explorer-trust-controls`, existing words preserved, no `role="switch"` and no "On"/"Off", `aria-disabled` and `aria-describedby` preserved when unavailable, toggling second leaves first pressed; with a line of the picture chosen, a press on the unavailable control leaves the line chosen and its preview open |
| AC2, AC3, AC7 | LC16 | Stylesheet rules for `.explorer-several` in `kilim.css` (46 px, -8 px overlap, clip-path, inside focus ring, 20 px sides at 860 px and under, forced-colors unclipped border) and `linen.css` (44 px, 8 px gap), and choices of one do not carry `explorer-several` |
| AC8 | LC17 | The rules that win in forced colours for each state in both looks: a visible edge in every one, a double `Highlight` edge on `Canvas` when pressed, `GrayText` when unavailable, no `SelectedItem`, and edge and padding that add up to the same size in every state, wide and narrow |
| AC9 | LC18, LC19 | A break after each underscore on the buttons that carry type names; the group and its buttons no wider than their container, a count that may go under its name, words at the left |

## Guard suites
- `test/tapestry-explorer-kilim.test.js`: `KM2` parity, `KM10` focus-ring contrast, `KM16` filled-state contrast & stability, `KM17` line-kind sample box invariance.
- `test/tapestry-explorer-tapestry.test.js`: exact button class strings on tapestry node labels.
- `test/tapestry-explorer-pressed-choice-bar.test.js`, `test/graph-graphical-view.test.js`, `test/explorer-trust-lens.test.js`, `test/tapestry-explorer-picture.test.js`, `test/tapestry-explorer-headers-picture.test.js`.

## Checks only a browser can verify
- Whether leaning buttons read clearly as separate controls at 390 and 1440 px in both Light and Dark.
- Whether the `--tp-wash` ground on unpressed Graphical View chips separates cleanly from the pale card without looking disabled.
- Whether wrapping rows of overlapping slanted buttons align neatly with 5 px row gaps.
- Whether forced-colours rendering shows distinct edges between adjacent buttons and pressed versus unpressed states, in a light and in a dark theme, at rest, under the pointer and focused.
