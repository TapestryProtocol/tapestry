# Book of Work: The whole graph's JSON Schemas and property trees, in one table

**Slug:** graph-health-audit
**Status:** Open
**Opened:** 2026-12-23
**Closed:** —
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-23: design the sub-tab "JSON Schemas and Property Trees" for the whole graph. Completion is *judged* against the bullets below.

### Acceptance frame

*(The owner approved story 1, which it restates, on 2026-12-23. The frame itself was not put to them word for word.)*

- [ ] One table shows every JSON Schema of the graph's concepts, with whether it exists in the Tapestry LMDB, whether it has a property tree, and whether the two match.
- [ ] A summary at the top says how many match and what is wrong with the rest.
- [ ] A panel that opens and closes sorts and filters the rows, which show 25 at a time by default.
- [ ] It never disagrees with a concept's own Health Audit tab.
- [ ] It changes nothing.

## Epics in this book
- `graph-health-audit`: story 1. Its later stories are not in this book.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/graph-health-audit/audit.md`
- Product feedback: `engineering-team/audits/graph-health-audit/prd-seed.md`
