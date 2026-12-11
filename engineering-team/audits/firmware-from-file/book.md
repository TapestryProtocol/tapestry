# Book of Work: Firmware from a file

**Slug:** firmware-from-file
**Status:** Open
**Opened:** 2026-12-07
**Closed:** —
**Gating:** **Human-gated.** The owner answers every gate. No Direction mode.

## Intent anchor

**Acceptance frame (no PRD).** The ask is the operator's, from 2026-12-07: export a tapestry from Neo4j to one JSON file, and import such a file into an empty instance. The first use is installing firmware without the firmware files in the repo and without nostr. The operator confirmed the frame below at story 1's planning, on 2026-12-07, so the bullets are the definition of done. Completion is *judged* against them.

### Acceptance frame

- [ ] **Export.** From the Tapestries page, the owner exports a chosen tapestry and everything beneath it to one JSON file, with the instance's key replaced by a placeholder.
- [ ] **Import.** On an instance that holds none of the file's own nodes, importing that file from a local file reproduces the same graph under the local key. *Widened by the operator on 2026-12-09 from "on an empty instance": an import that only works on a nearly empty instance is no better than a Neo4j dump and restore. Story 2 records it.*
- [ ] **Fresh clone.** On a fresh clone, after the import, the instance reports firmware installed and the firmware concepts resolve.
- [ ] **From a URL.** Import also works from an HTTPS URL, such as an S3 object.

Outside the frame:
- installing automatically on an empty instance's first start, which is a later book;
- signed nostr releases (ADR graph-operations-first-slice/0043, the later end state);
- authoring the real firmware;
- the Tapestries page listing what was imported (an accepted gap);
- shipping to production, which waits for the owner's word.

## Epics in this book

- `firmware-from-file`: named 2026-12-07, at story 1's planning.

## Provenance

- **Mode:** Acceptance-frame
