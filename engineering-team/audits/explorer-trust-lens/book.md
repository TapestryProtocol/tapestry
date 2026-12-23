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

*(It restates story 1, which the owner approved on 2026-12-23. The frame itself was not put to him word for word.)*

- [ ] The picture can be shaded by whether the owner's web of trust trusts each concept's author.
- [ ] Until the instance has any trust scores, other authors show as not scored yet, never as not trusted.
- [ ] The reader can choose to see only concepts by trusted authors, once scores exist.
- [ ] With the lens off, the picture is as it was.

## Epics in this book
- `explorer-trust-lens`: story 1.

## Gates

- Story 1: approved by the owner 2026-12-23 ("Approve and open the PR"), Done.
- ADR 0001 with Amendment 1: Accepted, the same answer.
- Test plan: approved, the same answer.
- Review: three rounds, PASS in round 3 (2026-12-23).
- Settled: "Only concepts by trusted authors" stays as built, off by default (the owner, 2026-12-23).
- Still open: merging the review's fixes into staging (the owner's separate yes), the owner's try-out, and production.

## Provenance
- **Mode:** Acceptance-frame
