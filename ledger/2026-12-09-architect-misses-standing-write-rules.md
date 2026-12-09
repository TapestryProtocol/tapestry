# An Architect picked a graph write with `run` without seeing the owner's standing rule that every graph write applies

**Id:** 2026-12-09-architect-misses-standing-write-rules
**Type:** meta
**Opened:** 2026-12-09 (dlist-watchlist #4, review round 1)
**Status:** OPEN
**Done:** —

ADR dlist-watchlist/0004 Decision 1 made `graph adopt` a write with `run`, as `import nostr` is, because it writes one transaction per item. The owner had ruled on 2026-11-14 that every graph write declares `apply` and no `run`. That ruling is ADR graph-operations-foundation/0004 Amendment 2, and test W1 in `test/operations/write-path.test.js` holds it over the shipped catalog. Neither the Architect nor the Architecture gate saw the conflict. The Implementer found it when W1 failed, and it took an owner ruling mid-implementation: `graph adopt` became the one named exception (ADR dlist-watchlist/0004 Amendment 2).

The rule lives only in an amendment deep in an older book's ADR and in a test. Nothing an Architect reads before choosing a declaration's shape points to it: not `engineering-team/roles/architect.md`, not the catalog doc, not the operations module's header. Fix shape: a short "standing rules for a catalog operation" list, with each rule's ADR and the test that holds it, in `docs/GRAPH_OPERATIONS_CATALOG.md` or `src/operations/index.js`'s header. Then add a line to the Architect's checklist to read it before choosing `run` or `apply`.

**Pointer:** `engineering-team/reviews/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md` (harness friction); ADR graph-operations-foundation/0004 Amendment 2; ADR dlist-watchlist/0004 Amendment 2.
