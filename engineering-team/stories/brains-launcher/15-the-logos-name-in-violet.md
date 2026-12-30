# Story 15: The logo's name in violet

**Status:** Draft, awaiting the owner's approval. The change and its tests were made before that approval.
**Created:** 2026-12-30
**Type:** Feature (a change to one drawing)
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 14.

## Background

The logo's drawing changed. The name "Tapestry" is now painted with a violet gradient, where it was one solid colour. The
repo draws the logo in two places: inside the launch page, and in two image files for the top bar inside a brain. Both have
to show the same drawing.

## User-facing description

As someone who uses Tapestry, I want to see the same logo on the launch page and inside a brain.

## Acceptance criteria

- [ ] **AC-1 The launch page.** The name is painted with one gradient, from deep to bright violet on a light ground and from
      bright to pale violet on a dark one. Each part of the mark stays one solid colour. The colours follow the ground behind
      the logo: in Kilim the bar is near-black in Light and yellow in Dark, and in Linen the ground goes with the mode.
- [ ] **AC-2 Inside a brain.** The top bar's two logo files have the same shapes, gradient and colours as the launch page, each
      for its ground.
- [ ] **AC-3 Nothing else changes.** The logo's shapes, size and place, the small mark, and every word on both pages are as
      they were.

## Concepts touched

None.

## Out of scope

- The top-level `brand/` folder, which holds an earlier drawing.
- The small marks, which have no name in them.

## Linked artifacts
- ADR: none. `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md` already says that both places show one
  drawing, and `engineering-team/decisions/brain-home/0002-look-choice-and-logo-ground.md` which version goes on which ground.
- Test plan: `engineering-team/stories/brains-launcher/15-the-logos-name-in-violet.test-plan.md`
- Review: not done
