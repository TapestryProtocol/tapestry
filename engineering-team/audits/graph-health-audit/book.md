# Book of Work: The whole graph's JSON Schemas and property trees, in one table

**Slug:** graph-health-audit
**Status:** Closed
**Opened:** 2026-12-23
**Closed:** 2026-12-24, on the unmerged branch `claude/youthful-cori-vtauec` (row `2026-12-24-json-schemas-audit-close-awaits-staging` tracks the merge)
**Gating:** Human-gated. The owner answers every gate.

## Intent anchor

- **Acceptance frame (no PRD).** The owner's ask, 2026-12-23: design the sub-tab "JSON Schemas and Property Trees" for the whole graph. Completion is *judged* against the bullets below.

### Acceptance frame

*(The owner approved story 1, which it restates, on 2026-12-23. The frame itself was not put to them word for word.)*

- [x] One table shows every JSON Schema of the graph's concepts, with whether it exists in the Tapestry LMDB, whether it has a property tree, and whether the two match.
- [x] A summary at the top says how many match and what is wrong with the rest.
- [x] A panel that opens and closes sorts and filters the rows, which show 25 at a time by default.
- [x] It never disagrees with a concept's own Health Audit tab.
- [x] It changes nothing.

## Epics in this book
- `graph-health-audit`: story 1. Its later stories are not in this book.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** high in the record; medium in how it runs on an instance, where it has not run yet

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/graph-health-audit/audit.md`
- Product feedback: `engineering-team/audits/graph-health-audit/prd-seed.md`
