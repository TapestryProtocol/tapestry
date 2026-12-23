# Story 1: trust-lens-on-the-picture

**Status:** Draft
**Created:** 2026-12-20
**Type:** Feature

## Background
The owner asked for a trust lens inside the new Explorer's graph picture: shade nodes by how much the viewer's point of
view trusts each author, keep "unknown" apart from "zero", and offer a way to hide untrusted nodes, fitting the picture's
existing legend and panels. The Explorer reads from everyone's point of view (PRD 7.2, D57). The only other point of view
the reads support is the instance owner's (`pov=owner`): a node counts when it has no author, is the instance's own, or
its author's GrapeRank influence in the owner's web of trust is above `VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF` (reads.js C2).
The "Seen from" switch is about which concept a word is seen through, not about trust.

## User-facing description
As the owner or an admin reading a graph's picture, I want to shade its concepts by whether the owner's web of trust
trusts their authors, and optionally see only the trusted ones, so that I can tell community claims I stand behind from
the rest without leaving the picture.

## Acceptance criteria
- [ ] AC-1: The picture card has a "Shade by trust" toggle, off on every visit. Off, the picture is exactly as before and
      no extra read is made.
- [ ] AC-2: On, the Explorer reads `GET /api/tapestry/graph/picture?pov=owner` once and gives each concept card one of five
      bands by its header: the instance's own; trusted (kept from the owner's point of view); below the trust cutoff (left
      out from the owner's point of view); not scored yet (the owner's read says no GrapeRank scores exist); no author.
- [ ] AC-3: "Not scored yet" never counts as "below the cutoff": when the owner's read answers `scored: false`, every other
      author shows as not scored, and "only trusted" is unavailable with the reason shown.
- [ ] AC-4: A legend beside the toggle names each band present, with its count, and says whose point of view it is.
- [ ] AC-5: "Only concepts by trusted authors", available once scores exist, hides the cards below the cutoff and every
      line or join that touches them, and says how many of how many concepts show.
- [ ] AC-6: The band is part of each card's accessible name and its look; the card's other looks (selected, muted) are kept.
- [ ] AC-7: A failed owner read leaves the picture as it was and says the lens could not read trust.
- [ ] AC-8: The tapestry picture gets the same lens, judged by the same owner read.
- [ ] AC-9: "Fit all" keeps the shading: each concept's mark in the default look takes its band; matched and selected
      marks keep their own looks.

## Concepts touched
None (read only).

## Out of scope
- Graded shading by influence value, and a per-author "not scored"; both need the picture read to return each author's
  influence (ADR 0001, proposal).
- The preview panel showing the band; the picture "Concept headers only" (story
  tapestry-explorer-concept-headers-only #1, now merged) can take the lens in a later story.
- Points of view other than the owner's.

## Open questions
- Does "only trusted" depart from D57? The owner confirmed that the Explorer shows everyone's point of view on every visit;
  this view is opt-in per picture and resets on each visit. The owner's call.
- The lens's words are proposed here and in ADR 0001; the product team owns the words file.

## Linked artifacts
- ADR: `engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md`
- Test plan: (Phase 3)
- Review: (Phase 5)
