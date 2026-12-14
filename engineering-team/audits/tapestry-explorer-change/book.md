# Book of Work: Tapestry Explorer, changing the graph

**Slug:** tapestry-explorer-change
**Status:** Open
**Opened:** 2026-12-14
**Closed:** —

## Intent anchor

- **Acceptance frame (no PRD).** The PRD `product-team/prd/tapestry-explorer.md` covers the first version, which only reads (D3), and leaves changes to Phase 2. Phase 2's scope is the Loom roadmap block A12 (proposal P-214) and its design round A12.1. Completion is judged against the bullets below.

### Acceptance frame

The owner's ask (P-214): "Edits and updates. Make new element, edit a property, edit the raw json, make a set, move a relationship, delete, etc." The raw JSON edit was left out at design. Done means the owner or an admin can, from the Explorer's pages:

- [ ] make a new element of a concept, warned first when the name is taken (A12.5);
- [ ] make a concept (A12.6);
- [ ] add a node to a concept or set, and take it out (A12.7);
- [ ] edit a word's name, description and fields, and add a field (A12.8);
- [ ] add, change and remove a concept's properties (A12.9);
- [ ] add and remove a relationship, and move one of its ends (A12.10);
- [ ] make, nest, take out and delete a set (A12.11), and move an element between sets (A12.12);
- [ ] rename and delete a concept (A12.13), and delete a node after seeing what goes with it (A12.14).

Each change goes through the graph's operations and shows their answer in the reader's words, built from the design guide's section "Changing the graph: the pieces every change shares".

## Epics in this book
- `tapestry-explorer-change` — every Phase 2 screen story.

## Provenance
- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*
- Build audit: `engineering-team/audits/tapestry-explorer-change/audit.md`
- Product feedback: `engineering-team/audits/tapestry-explorer-change/prd-seed.md`
