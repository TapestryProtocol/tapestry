# Story 23: Form for several-choice controls

**Status:** Proposed, waiting for the owners' approval
**Created:** 2026-12-31
**Type:** Improvement

## Background
Seven controls in the Explorer let a reader choose several options at once (relationship types, node labels, line kinds, and the two trust controls under the whole picture). Each currently shares the look of a choice of one. They need a distinct form matching the design system's `Picks` while leaving every choice of one untouched.

## User-facing description
As a reader, I want controls that accept several choices at once to share one distinct form across both looks, so that I can tell them apart from choices of one and see which options are pressed.

## Acceptance criteria
- [ ] AC1: Given the seven controls (Concept Relationships types, Word Relationships types, whole-graph Nodes labels, tapestry Nodes labels, Graphical View line kinds, PictureFoot relationship types, and TrustLens controls), each container carries `explorer-several`.
- [ ] AC2: Given Kilim (`data-skin="1"`), buttons inside `.explorer-several` lean by `--tp-slant`, overlap by 8 px, stand at least 46 px high, have no border, keep their focus ring inside the clipped shape, and gain an unclipped border in forced colours.
- [ ] AC3: Given Linen (`data-skin="2"`), buttons inside `.explorer-several` sit 8 px apart, stand at least 44 px high, and keep a 1 px border.
- [ ] AC4: Given Control 5 (Graphical View line kinds), hidden kinds drop their line-through while keeping their faded sample, unpressed buttons take `--tp-wash` in Kilim so they stand apart from the pale card, and the Dark sample patch keeps constant dimensions across pressed states.
- [ ] AC5: Given Control 6 (PictureFoot relationship types), the heading "Relationship types" stands above a wrapper `span.explorer-choices.explorer-several` holding the buttons.
- [ ] AC6: Given Control 7 (TrustLens controls), both controls remain pressed buttons using their existing words ("Shade by trust", "Only concepts by trusted authors") without adding "On" or "Off", keeping `aria-disabled` and `aria-describedby` when unavailable.
- [ ] AC7: Given any of the seven controls, each button keeps its exact existing classes, `aria-pressed`, words, count, order, disabled rule, and action; pressing one leaves all siblings unchanged. Choices of one never carry `explorer-several`.
- [ ] AC8: Given forced colours in a light or a dark theme, when a button of the seven controls is pressed, then its words are readable on the page's own ground and a double edge in the highlight colour marks it, an unavailable one is grey, and pressing a button changes neither its size nor the place of the others.
- [ ] AC9: Given a screen of 320 px, when a button's name is longer than the screen is wide, then the button stays within the screen and the name breaks after an underscore.

## Concepts touched
None.

## Out of scope
- Turning Control 7 into two switches with "On" and "Off" (open question for the owners in ADR 0014).
- Wrapping or reflow fixes on pages that keep the 760 px floor.
- Changing any choice of one, link choice, or single-select tab control.

## Open questions
- Whether unpressed buttons in Control 5 take `--tp-wash` on a pale card in Kilim (built that way as proposed).
- Whether hidden line kinds in Control 5 drop the line-through on their words (built that way as proposed).
- Whether the two trust controls under the whole picture may take switches with "On" and "Off" (already present in `CH320` for firmware safety); kept as buttons until decided.

## Linked artifacts
- ADR: [`tapestry-explorer-finish/0014`](../../decisions/tapestry-explorer-finish/0014-remaining-lists-and-several-choice-controls.md)
- Test plan: [`23-several-choice-controls.test-plan.md`](./23-several-choice-controls.test-plan.md)
