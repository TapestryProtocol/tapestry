# Book of Work: External sources — adopt, and follow a list

**Slug:** external-sources
**Status:** Open
**Opened:** 2026-12-03
**Closed:** —

## Intent anchor
**Acceptance frame (no PRD)** — Vinney's ask (2026-12-02, 2026-12-03; Loom proposal P-177), restated from `docs/EXTERNAL_SOURCES_DESIGN_HANDOFF.md`.

### Acceptance frame
- [ ] Every Tapestry instance knows what an external source is: `source type`, `external source` and the relationship type `SOURCED_FROM` come with firmware.
- [ ] A person can adopt an item another author filed under a list of theirs: their own plain element of that name, `SOURCED_FROM` an external source that carries an `inherit` `b` to the original, with the original read in. One element per name, however many people published it.
- [ ] A person can follow a list of theirs, naming whom they trust for it (their point of view, or a list of people), and their instance adopts those people's new items on a schedule, with no button pressed.
- [ ] The protocol docs say so, and mark the curated copy (`curated-dlist-update` ADR 0001) superseded.

## Epics in this book
- `external-sources` — the firmware concepts, adopt, follow, and the docs.
