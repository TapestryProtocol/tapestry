# Story 6: The Explorer in the top bar

Status: Built, waiting for the owners' approval. The story, the tests and the ADR's amendment were written together with the code, and none of them has passed a gate.
Epic: `brain-home`
Date: 2026-12-29

## Background

On a brain the Explorer is reached from the Advanced page and, with Advanced tools on, from the account menu. An owner with Advanced off has no link to it on Home. The Explorer already has the brain's top bar (story 2), with no link marked in it.

## User-facing description

As the owner or an admin of a brain, I want the Explorer beside Settings in the top bar, so that I can open it from any page of my brain without turning anything on.

## Acceptance criteria

- AC1 (The link): On a brain the bar's links are `Home`, `Explorer`, `Settings`, and `Advanced` where that is turned on, in that order. `Explorer` goes to `/explorer`.
- AC2 (The page in view): On `/explorer` and every address under it, `Explorer` is the current link, drawn as the others are on their pages, with `aria-current="page"`. No other link is.
- AC3 (One line): The bar stays one line, 64 px high, from 320 px up, with four links and the longest address. No link is hidden or cut, and none is smaller than 14 px type. Under 700 px each link is 44 px high.
- AC4 (The address gives way): Where fewer than about 60 px are left for the address it is not shown. On Home, Connect, Advanced and Settings that is under 380 px, and under 460 px with Advanced on. In the Explorer it is from 700 to 819 px, for an admin with Advanced on.
- AC5 (Nothing else): The pages below the bar, the Advanced page's own list, and the Explorer's earlier bar off a brain, for a guest and for a signed-out visitor are as they were.

## Concepts touched

None. The story adds a link; it reads and writes nothing in the graph.

## Out of scope

- The Advanced page and the account menu still list the Explorer too.
- Every other page listed under Advanced.
- When the account button and an admin's line appear in the Explorer's bar. Both wait for its role check, as before.

## Linked artifacts

- ADR: `engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md`, the amendment for this story
- Test plan: `engineering-team/stories/brain-home/6-the-explorer-in-the-top-bar.test-plan.md`

## Deviations

- Under 344 px with Advanced on, the four words stand 4 px apart, which is about the width of a space.
- The account button is 40 px on a phone, as before.
