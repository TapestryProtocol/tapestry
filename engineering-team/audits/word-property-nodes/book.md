# Book of Work: Give *word* its property nodes

**Slug:** word-property-nodes
**Status:** Closed
**Opened:** 2026-12-22
**Closed:** 2026-12-22
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-22: "Let's start a child session so we can fix word, first in david.tapestry.ninja, then in staging." Of the ways put to him he chose the small code change. Completion is *judged* against the bullets below.

### Acceptance frame

*(Confirmed by the owner at story 1's Planning gate, 2026-12-22: "Approved.")*

- [x] On david.tapestry.ninja, then on staging, "It fits its own JSON Schemas" and "Its property tree and it match" both pass for *word*'s JSON Schema.
- [x] A plain word whose own concept is in order is no longer held back by *word*: "wot.grapevine.network" on staging, and "Holland Lop, from 81b2ba84" on david.tapestry.ninja, read "This node can be reduced."
- [x] *word*'s JSON Schema still has `graphContext`.
- [x] No word that validated before stops validating, counted before and after each write.
- [x] Each write had a backup first and the owner's yes for that instance, and is recorded in this book with its change entries.

### Progress

| Instance | Backup | Write | Result |
|---|---|---|---|
| david.tapestry.ninja | `20261222T195800Z-bc865330` | 2026-12-22 19:59:25 UTC, change entry `f2ce6ddd-b778-48f0-87af-bfa9704ff754` | Every bullet holds there (story 2's review) |
| staging | `20261222T202336Z-1306abe4` | 2026-12-22 20:26:07 UTC, change entry `8ed5188e-6229-4319-a147-a50009071b0b` | Every bullet holds there (story 3's review) |

## Epics in this book
- `word-property-nodes` — the property operations learn to write *word*, then *word* is fixed on each instance.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** high

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/word-property-nodes/audit.md`
- Product feedback: `engineering-team/audits/word-property-nodes/prd-seed.md`
