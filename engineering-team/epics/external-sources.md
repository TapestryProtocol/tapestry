# Epic: external-sources

**Created:** 2026-12-03
**Status:** Planned
**Book:** `engineering-team/audits/external-sources/book.md` (acceptance-frame)
**Provenance:** Loom proposal P-177 ("Adopt into a list of mine, automatically, the items trusted people add to it"), approved by the team per Vinney on 2026-12-03 (not yet accepted on Loom's Proposals page). The protocol half was scoped with Vinney on 2026-12-02 and 2026-12-03 and is captured in `docs/EXTERNAL_SOURCES_DESIGN_HANDOFF.md`, whose §5 records his answers. Built first outside this repo, in the brainstorm-harness CLI (`brain adopt`, `brain follow`), running against vinney.tapestry.ninja.

## Goal
A person keeps their own element for something another author published, with where it came from recorded in the graph, and can have their instance do this by itself for a list they follow. It replaces the curated copy.

## Stories (planned at kickoff)
`stories/external-sources/`, in dependency order. Each leaves something a person can use.
1. `1-firmware-knows-external-sources.md` — firmware brings `source type` (its first element firmware's `nostr-event` concept), `external source` and the relationship type `SOURCED_FROM`; a `SOURCED_FROM` letter between two of an author's own nodes yields its relationship. Feature.
2. `2-adopt-one-item.md` — on a list of mine, an item by another author can be adopted: my element (found by name, else made), its external source with the `inherit` `b`, the `SOURCED_FROM` letter, the original read in; the list shows my element's sources. Feature.
3. `3-follow-a-list.md` — a Following section: a list of mine, whom I trust for it (my point of view, or a list of people), on or off; one Scheduled Task adopts their new items. Feature.
4. `4-curated-copy-superseded.md` — the docs: the family-table row, Assistant Designation's "Curation copies" and Stamping's paragraph point at external sources; `curated-dlist-update` ADR 0001 marked superseded. Doc (docs-mode). Whether the curated-list pages are removed is decided here, not assumed.
5. `5-b-may-name-an-event-id.md` — the `b` spec: element 2 may be an event id as well as an address; an `inherit` to an id is a fixed definition (the id names one version). Approved by Vinney 2026-12-03 (handoff Q3). Doc (docs-mode).

Later, outside this book: an adopt Pin, once G5.6 (Pins & Pinnings) lands (P-177 story d).

## Carried open questions
- **Q3** (handoff §5): answered — no `event id` property; `b tag` holds whatever the `b` names, and story 5 lets a `b` name an event id.
- **Q7** (handoff §5): answered — no new draft; the firmware descriptions carry the meaning (ADR 0001).
- Firmware is moving to signed releases (Loom A10.45–A10.53, David). Story 1 adds to `firmware/` as it is today.
