# Book of Work: The core of the Tapestry LMDB protocol

**Slug:** tapestry-lmdb-protocol
**Status:** Open
**Opened:** 2026-12-01
**Closed:** —
**Gating:** **Human-gated.** The owner answers every gate. No Direction mode.

## Intent anchor

**Acceptance frame (no PRD).** The ask is Loom proposal **P-168**, "Adopt the core of the Tapestry LMDB protocol: a node's value, its cache and its states", which the owner accepted on 2026-12-01. It became decision task **A10.54**. The design is [docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md): ten decisions, C1 to C10, in its §3, and an outline of the build in its §7. Completion is *judged* against the bullets below.

The bullets restate P-168's story list in drafting, not in the owner's words. The first two are the ratification. The other seven are the builds, in the order of the doc's §7, and each waits for the ADR that decides it. The owner confirmed the frame at story 1's planning gate, on 2026-12-01, so the bullets are the definition of done.

### Acceptance frame

- [ ] **Ratified.** The ten core decisions are accepted ADRs in this repo, in three:
  - where a node's content lives, and which copy counts (C3, C10, C4, C5, C6);
  - what a Word is, and what a validation node judges (C1, C2);
  - the pointer (C7, C8, C9).
- [ ] **The docs agree.**
  - The BIBLE and the fourth invariant in CLAUDE.md say what the ADRs decide, with what is decided kept apart from what is built.
  - The entries of the owner's glossary that the decisions change are revised on david.tapestry.ninja, each edit with his yes.
- [ ] **The store is safe.** The LMDB is on the data volume and in `lifecycle backup` and `restore`. Nothing is written to it as an only copy before then.
- [ ] **Two tables.** The store keeps values that exist nowhere else apart from copies the graph can rebuild.
- [ ] **The pointer is a whole value.** Only a value that is exactly `lmdb:` and a tapestryKey is read as a pointer, and a large field is written and read through the graph operations.
- [ ] **`tapestryValue` is the node's content.** Names move to the `name` property first, and the reads with them.
- [ ] **The state is on the node,** and unpacking takes a node from Packed to Expanded, after which the property counts.
- [ ] **Rebuilds leave only copies alone.** The derive step and the cache operations (Loom A10.36) write and drop rebuildable copies, and never a value that exists nowhere else.
- [ ] **A concept whose elements aren't Words,** starting with images.

Outside the frame: the research half (the doc's §4, R1 to R6: atoms, value nodes, the reduced state and the `.tsy` file), which the owner takes up separately, in the Explorer's "Node reduction" tab (book `node-reduction-verdict`, 2026-12-21); where Tapestry Improvement Proposals live (the doc's question 14; Loom A7.1 and A7.2); and shipping to production, which waits for the owner's word.

## Epics in this book

- `tapestry-lmdb-protocol` — named 2026-12-01, at story 1's planning. Its first three stories are the ratifications (Loom A10.54), and its glossary and build stories follow.

## Provenance

- **Mode:** Acceptance-frame
- **Confidence at close:** —

## Close artifacts *(filled by `/close-book`)*

- Build audit: `engineering-team/audits/tapestry-lmdb-protocol/audit.md`
- Product feedback: `engineering-team/audits/tapestry-lmdb-protocol/prd-seed.md`
