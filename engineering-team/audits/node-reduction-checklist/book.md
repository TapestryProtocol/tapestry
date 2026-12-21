# Book of Work: Node reduction, the readiness checklist

**Slug:** node-reduction-checklist
**Status:** Open
**Opened:** 2026-12-20
**Closed:** —

## Intent anchor

- **Acceptance frame (no PRD)** — the owner's ask, restated and confirmed at kickoff. Completion is *judged* against the bullets below.

### Acceptance frame

The owner's ask, 2026-12-20: "For now, let's build the above checklist and make it functional. Let's not do anything more than that yet."

- [ ] A word's Advanced has a "Node reduction" tab, beside "Neo4j properties" and "Stored JSON".
- [ ] The tab shows a checklist: whether the word's Tapestry JSON is in the Tapestry LMDB and fits its JSON Schemas; the list of JSON Schemas that have a validation thread to the word; and, for each JSON Schema, whether its Tapestry JSON exists, whether it is a usable JSON Schema, whether it fits its own JSON Schemas, and whether the word fits it.
- [ ] Each check shows its result, with a green checkmark when it passes.
- [ ] The two property tree checks (whether a JSON Schema has a property tree, and whether the two match) stand as placeholders until the owner and Claude have discussed them.
- [ ] Nothing more: no check of whether the node is already reduced, and no way to reduce it.

## Epics in this book
- `node-reduction` — the Node reduction tab; story 1, the readiness checklist.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/node-reduction-checklist/audit.md`
- Product feedback: `engineering-team/audits/node-reduction-checklist/prd-seed.md`
