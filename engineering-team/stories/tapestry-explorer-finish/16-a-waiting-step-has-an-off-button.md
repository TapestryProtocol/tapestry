# Story 16: A waiting step has an off button

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
On Set up, a step whose turn has not come keeps its Install button, and the button cannot be pressed. In both looks it can be taken for one that works. Kilim draws it as a pale box with a dark edge, which stands out on the ground more than the row it belongs to. Linen draws its label heavier than the label of the button that does work.

The design system has an off button for each look. In Kilim it is a darker patch of the ground with no edge. In Linen it is an outline in the line colour, with soft words at the weight of any other button.

Kilim's shared look for controls that are off has an edge on purpose, because the design system's fill was loud on a light card and could not be seen on a dark one (story 7). A waiting step has no card. It stands on the ground, where the design system's fill was meant to be.

## User-facing description
As an instance's owner, I want a step I cannot install yet to have a button that looks off, so that I press the one that works.

## Acceptance criteria
- [ ] Given Kilim, Light or Dark, then a waiting step's button has the design system's off fill and words, and no edge.
- [ ] Given Linen, Light or Dark, then the off button's label is no heavier than the label of the button that works, and its colours and outline are as they were.
- [ ] Given a waiting step, then its button is still disabled, keeps its size to within a few pixels, and the sentence that says what to install first still stands under the name.
- [ ] Given any other control that is off, on Set up or another page, then it looks as it did.

## Concepts touched
None.

## Out of scope
- Kilim's shared look for controls that are off.
- The slanted shape of the design system's Kilim button. Set up's buttons stay square (ADR 0008).

## Open questions
- In Kilim the off fill is close to the ground: 1.42:1 in Light and 1.25:1 in Dark, under the 3:1 that story 7 asks of every other control that is off. The words are over 7:1. Is the design system's fill accepted here?
- In Kilim an off button on a card keeps the shared look: the firmware's button for a person who is not the owner, and the other packs' buttons while one installs. Should they change too?
- In Linen the design system's off button is still an outlined box. Is that off enough?

## Linked artifacts
- ADR: none
- Test plan: [`16-a-waiting-step-has-an-off-button.test-plan.md`](./16-a-waiting-step-has-an-off-button.test-plan.md)
