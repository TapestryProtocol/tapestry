# Book of Work: The trust lens on the Explorer's graph picture

**Slug:** explorer-trust-lens
**Status:** Open
**Opened:** 2026-12-20
**Closed:** —
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-20: a trust lens inside `/explorer`'s graph picture that
  shades nodes by how much the viewer's point of view trusts each author, keeps unknown apart from zero, and offers a way
  to hide untrusted nodes, fitting the picture's legend and panels. On 2026-12-23 he asked for it to be pushed "so I can
  play with it". Completion is *judged* against the bullets below.

### Acceptance frame

*(It restates story 1, which is still a draft awaiting the owner. The frame itself was not put to him word for word.)*

- [ ] The picture can be shaded by whether the owner's web of trust trusts each concept's author.
- [ ] An author the instance has no scores for shows as not scored, never as untrusted.
- [ ] The reader can choose to see only concepts by trusted authors, once scores exist.
- [ ] With the lens off, the picture is as it was.

## Epics in this book
- `explorer-trust-lens`: story 1.

## Gates still open

- Story 1: Draft, awaiting the owner's approval.
- ADR 0001: Proposed, awaiting the owner.
- Test plan: drafted after the build, awaiting the owner.
- Review: not done.
- Open question for the owner: whether "Only concepts by trusted authors" departs from D57 (story 1).

## Provenance
- **Mode:** Acceptance-frame
