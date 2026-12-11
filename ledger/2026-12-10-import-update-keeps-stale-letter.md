# An import that updates a signed node leaves the node's old letter in the local relay

**Id:** 2026-12-10-import-update-keeps-stale-letter
**Type:** docs
**Opened:** 2026-12-10 (firmware-from-file #3 review, non-blocking finding 1)
**Status:** OPEN
**Done:** —

**What happens.** When `import file` updates a node of the instance's own that already had a signed letter, for example a firmware node a repo install signed, Neo4j gets the file's version. The node keeps its `id` and `NostrEvent` label, and the local relay still holds the old letter.
- Surfaces that read the relay show the old version until the node is next exported to nostr.
- Neo4j, the definitive self, holds the right data.

**The docs are also off.** `BIBLE.md:383` says imported nodes have no letter, which is true only of nodes the import creates.

**Fix shape:** a sentence in BIBLE §6 and `docs/TAPESTRY_GRAPH_FILE.md`. Optionally, the import could report "letter out of date" for such nodes.

**Pointer:** `engineering-team/reviews/firmware-from-file/3-import-a-newer-version.md`; `src/operations/catalog/import/file.js:313-340`
