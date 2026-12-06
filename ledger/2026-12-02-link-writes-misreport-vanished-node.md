# graph link-set and add-relationship answer that a link was there before, when a node it needs was deleted meanwhile

**Id:** 2026-12-02-link-writes-misreport-vanished-node
**Type:** bug
**Opened:** 2026-12-02 (graph-operations-first-slice #17, Loom A10.17: design review)
**Status:** DONE
**Done:** 2026-12-03 (story graph-operations-first-slice #52)

**What was seen.** Both find their two nodes, then `MERGE` a link between them. When another write deletes one of the nodes between the two, the `MERGE` matches nothing, creates nothing, and they answer `already-linked` (`src/operations/catalog/graph/link-set.js`) or `already-there` (`add-relationship.js`). No link was there. Nothing wrong is written: the answer is wrong. Seen on Neo4j 5.26.10 for both (2026-12-02, story 17's Evidence). `graph delete-concept` and `delete-set` make it likelier than `delete-node` did, since they delete sets and supersets.

**Fix shape.** When no row comes back from the `MERGE`, refuse `unknown-node`, naming the node that is gone, as the check before it does. A row with nothing created is still the repeat.

**Pointer:** `engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md` (Consequences); `src/operations/catalog/graph/link-set.js`, `add-relationship.js`.
