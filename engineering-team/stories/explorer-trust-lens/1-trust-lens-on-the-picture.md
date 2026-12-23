# Story 1: trust-lens-on-the-picture

**Status:** Done *(approved by the owner on 2026-12-23 with "Approve and open the PR", after the review's PASS in round 3;
the code went to staging that day in PR 617, and the review's fixes go in their own pull request)*
**Created:** 2026-12-20
**Updated:** 2026-12-23, after the review: written to match what was built and fixed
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
- [ ] AC-2: On, the Explorer reads `GET /api/tapestry/graph/picture?pov=owner` once and gives each concept one of five
      bands by its header: this instance's own; trusted (kept from the owner's point of view); not trusted (left out from
      the owner's point of view); not scored yet (the owner's read says no trust scores exist on the instance); no author.
- [ ] AC-3: "Not scored yet" never counts as "not trusted": when the owner's read answers `scored: false` (or no answer
      about scores), every other author shows as not scored yet, and "Only concepts by trusted authors" stays on screen
      but can't be used, with its reason shown and tied to it.
- [ ] AC-4: A legend beside the toggle names each band present, with its count, and says whose point of view it is.
- [ ] AC-5: "Only concepts by trusted authors", usable once scores exist, hides the concepts that aren't trusted and every
      line or join that touches them, and says how many of how many concepts show and that lines to the hidden ones go
      too. A class thread is never cut partway: a concept goes with its superset and all its lines, and no line is made up
      to bridge a gap. Turning it on drops a selection it would hide, and its preview.
- [ ] AC-6: No band depends on colour alone. Each band has its own edge pattern as well as its colour (own solid, trusted
      double, not trusted dotted, not scored dashed, no author a hairline), and a concept card names its band in words,
      seen and read out. A superset card shares its concept's look but carries no verdict words, since the verdict is
      about the concept's author. The card's other looks (selected, muted) are kept.
- [ ] AC-7: Until the owner's read is in, and if it fails or is refused, nothing is shaded and no band is listed: the
      lens says it is reading, or that it could not read trust, and the picture stays as it was.
- [ ] AC-8: The tapestry picture gets the same lens, judged by the same owner read, and starts fresh when the tapestry
      changes.
- [ ] AC-9: "Fit all" keeps the shading: each concept's mark in the default look takes its band's colour and a dash
      pattern of its own; matched and selected marks keep their own looks. Its accessible name counts the concepts shown.

## Words on screen
All new; none is in the design words file yet (ledger `2026-12-20-trust-lens-words-await-design`). They live in
`TRUST_WORDS` in `src/lib/explorerTrust.js`.

| Where | Words |
|---|---|
| The toggle | "Shade by trust" |
| The narrowing choice | "Only concepts by trusted authors" |
| Under the buttons, while on | "Shaded by the instance owner's web of trust: whether it trusts the author of each concept." |
| While the owner read is under way | "Reading trust from the owner's point of view…" |
| When it fails or is refused | "The Explorer could not read trust from the owner's point of view, so nothing is shaded." |
| On an instance with no scores | "Trust scores haven't been worked out on this instance yet, so other authors show as not scored, and the picture can't be narrowed to trusted authors." |
| Under only-trusted | "Showing {n} of {total} concepts: those by trusted authors. Lines to the hidden ones are hidden too." |
| The legend's name (read out only) | "Trust" |
| The five bands, in the legend and on each concept card after " · " | "This instance's own" · "Trusted author" · "Not trusted" · "Not scored yet" · "No author" |

## Concepts touched
None (read only).

## Out of scope
- Graded shading by influence value, and a per-author "not scored": the server tells only whether the instance has any
  scores, so once it has some, an author with no score of their own reads as "Not trusted". Both need the picture read to
  return each author's influence (ADR 0001, Option B, proposed).
- The preview panel showing the band; the picture "Concept headers only" (story
  tapestry-explorer-concept-headers-only #1, merged) can take the lens in a later story.
- Points of view other than the owner's.

## Decisions
- "Only concepts by trusted authors" stays as built: off on every visit, cleared when the lens turns off, and it changes
  no list. It narrows one picture to the owner's point of view where PRD 7.2 and D57 have the Explorer read everyone's;
  the owner chose to keep it (2026-12-23).

## Open questions
- The lens's words wait for the product team's words file.

## Linked artifacts
- ADR: `engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md` (with Amendment 1)
- Test plan: `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.test-plan.md`
- Review: `engineering-team/reviews/explorer-trust-lens/1-trust-lens-on-the-picture.md`
