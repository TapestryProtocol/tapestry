# PRD Seed: Brains (a personal Tapestry instance for each team member)

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/brains-launcher/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** medium. The frame and both stories are recorded, and every item was checked live. Who brains are for
beyond the team, and what they are for in the end, was never written down.
**Date:** 2026-12-02

> This is a **reverse-engineered baseline** in the product-team PRD shape, built from what shipped. It is a *strawman for
> the product team*, not a ratified spec. Each section is tagged `[FROM FRAME]`, `[INFERRED]` or `[UNKNOWN — product
> input needed]`.

## 1. Product vision

`[FROM FRAME]` A team member gets their own Tapestry instance, a "brain", at `<slug>.tapestry.ninja` with one button.
It is owned by their nostr key and starts blank, so they can add their agent as an admin and put their own knowledge in
without setting up a droplet by hand.

`[INFERRED]` The brains are where the team tries what it is building: they follow `staging`, not `main` (ADR 0001
amendment 1), so a team member lives on the newest build.

`[UNKNOWN — product input needed]` Whether brains stay an internal dogfood tool, or are the first form of a hosted
offering for people outside the team. Much of the carry-forward (privacy, backups, a second backend) depends on it.

## 2. Personas

- `[FROM FRAME]` **The allowlisted team member.** Has a NIP-07 signer, wants their own instance, launches it, signs in as
  owner, adds their agent as an admin.
- `[FROM FRAME]` **The team member's agent.** Signs in with its own key as an admin and writes to the brain.
- `[INFERRED]` **The operator.** Holds the droplet's root, edits the allowlist by hand, reads the runbook, and can
  change a brain's `.env`.
- `[INFERRED]` **Anyone with a brain's URL.** Can read everything in it.

## 3. Scope (as-built)

- `[FROM FRAME]` Launch, sign in as owner, add an admin, roll, destroy and restore within a grace week, reboot recovery,
  isolation between brains, memory within the droplet's budget.
- `[INFERRED]` A launch chooses whether the brain publishes to outside relays; unticked by default; the choice lasts
  through every roll and restore (story 2).
- `[INFERRED]` Neo4j Browser access to one's own brain.
- `[INFERRED]` Brains roll only on pushes to `staging` that change what they run.

## 4. Domain model

- `[INFERRED]` **Brain:** a slug, an owner pubkey, a status (`creating`, `running`, `failed`, `stopped`, `destroyed`) with a separate `queued` flag,
  an image tag, and a publish setting held in its own `.env`. One droplet holds up to a capped number.
- `[INFERRED]` **Allowlist:** the keys that may launch. Edited by the operator, not from the page.
- `[INFERRED]` **Grace week:** a destroyed brain's data is kept seven days, then reaped and its slug freed.
- `[INFERRED]` No Tapestry concepts are added or changed. A brain is an ordinary Tapestry instance with firmware
  installed on first boot.

## 5. Design rules (as-built)

- `[INFERRED]` Honest about reach: the page says a brain's contents are readable by anyone with its URL, and the publish
  box says what it sends outside.
- `[INFERRED]` Safe defaults: local-only publishing unless asked; only the JSON value `true` widens a brain's reach; a
  failure keeps a brain's data if it ever ran.
- `[INFERRED]` A self-hoster can do by hand everything the launcher does (ADR 0001 Consequences).
- `[UNKNOWN]` No visual guide was recorded for the launcher page; it is a single dark page with plain controls.

## 6. Carry-forward & open questions

From audit §6:
- The owner's outside-publishing switch in a brain's own Settings (Loom G6.7: both stories passed review on branch `G6.7-owner-publish-switch`, 2026-12-03; not yet on `staging`).
- A faster first launch through a shared pre-built starting point.
- Private brains.
- Backups and monitoring; a page for stopped brains; per-brain version pinning; editing the allowlist from the page; a
  second backend.
- Showing a brain's publish setting on the launcher page.
- The shared disk: one brain can fill it for all.

## 7. What product must validate

- [ ] Who brains are for: the team only, or people outside it (§1).
- [ ] Whether "public to anyone with the URL" is acceptable for that audience, or private brains come first.
- [ ] Whether a first launch of 8 to 10 minutes is acceptable beyond the team.
- [ ] Whether brains should keep following `staging`, or some should follow a steadier line.
- [ ] Which of the carry-forward items, if any, form the next book.
