# Book of Work: A concept's Health Audit tab, first version

**Slug:** concept-health-audit
**Status:** Open
**Opened:** 2026-12-23
**Closed:** —
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-22: "would it make sense to have a similar-appearing Health Audit page for individual concepts". He settled a mockup's five design choices, then answered the offer of a first version with three checks: "Yes, write the story". Completion is *judged* against the bullets below.

### Acceptance frame

*(It restates story 1, which the owner approved on 2026-12-23. The frame itself was not put to him word for word.)*

- [ ] A concept's page has a "Health Audit" tab that audits that very concept.
- [ ] Its top says whether the checks that are built pass, and says that more are still to come.
- [ ] It says whether the eight core nodes exist, whether each core node, Set and property is an element of some concept, and whether the JSON Schema and the property tree match.
- [ ] Each fault is named, with a link to where it is mended or, where the Explorer can't mend it, to where it shows.
- [ ] It changes nothing.

## Epics in this book
- `concept-health-audit`: story 1. Its later stories are not in this book.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/concept-health-audit/audit.md`
- Product feedback: `engineering-team/audits/concept-health-audit/prd-seed.md`
