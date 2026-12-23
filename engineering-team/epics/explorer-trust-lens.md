# Epic: explorer-trust-lens

**Created:** 2026-12-20
**Status:** Approved *(the owner asked on 2026-12-20 for a trust lens inside `/explorer`'s graph picture, and approved story 1 on 2026-12-23)*

## Goal

Let a reader of the Explorer's graph picture see, at a glance, which concepts come from authors the instance owner's web
of trust trusts, and, when they choose, look at only those, without changing what the Explorer lists by default.

## Why it matters

Tapestry's point is that anyone may publish a concept and each point of view decides what counts (CLAUDE.md principles
1 to 3). The Explorer reads from everyone's point of view on every visit (PRD 7.2, D57), so today nothing in it shows
whose concepts the owner's web of trust stands behind. The reads already know (`pov=owner`, reads.js C2); the picture
just doesn't say.

## Stories

1. `stories/explorer-trust-lens/1-trust-lens-on-the-picture.md` — shade the picture's cards by the owner's trust
   verdict, with an opt-in "only trusted" view. *(Done)*

## Key facts / guardrails

- **D57 stands.** The lens is off on every visit and changes no list; the opt-in "only trusted" view is the reader's
  choice for this picture only, and is the owner's call to keep (see the story's open question).
- **No new server read.** The verdict is the one `graph picture?pov=owner` already makes (C2's cutoff); graded scores
  and a per-author "not scored" need a server change, proposed in ADR 0001, not built.
- **Engineering does not write into `product-team/`.** The lens's words wait for the design words file (ledger row
  `2026-12-20-trust-lens-words-await-design`).
