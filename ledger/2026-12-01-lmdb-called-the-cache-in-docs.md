# Three places still call the whole Tapestry LMDB "the cache", which ADR tapestry-lmdb-protocol/0001 makes one of its two tables

**Id:** 2026-12-01-lmdb-called-the-cache-in-docs
**Type:** docs
**Opened:** 2026-12-01 (`tapestry-lmdb-protocol` #1, Loom A10.54, review round 1: non-blocking 1)
**Status:** OPEN
**Done:** —

ADR `tapestry-lmdb-protocol/0001` ratifies two tables in the one store: a value table, for values that exist nowhere else, and a cache table, for copies the graph can rebuild. Its Consequences say that the texts which call the whole store "the cache" need "the cache table". Story 1 left three of them as they were, since none is in the ADR's notes:

- **`docs/GRAPH_OPERATIONS_CATALOG.md` §7,** the cache operations: "Only the derive step writes to the cache (D10)" (`:193`), and "Today `POST /api/tapestry-key/:key` writes to the cache directly" (`:201`). Its §9, the table of today's routes (`:246`), also keeps `offload` under `lifecycle migrate`, where the ADR leaves the offload's fate open (Decision 13, e).
- **`OPERATIONS.md` §16,** on backups (`:1192`): a backup does not hold "the LMDB cache". That is true today, when the whole store is a cache. Once the value table is built, the backup holds it.
- **Loom A10.36,** the task for `cache get`, `check` and `rebuild`: its text says "Only the derive step writes to the cache (D10)". That text is the owner's to change, on Loom. Nothing has been written there.

**Fix shape.** The catalog says "the cache table", and says the cache operations read, check and rebuild that table only (the ADR's Decision 10). OPERATIONS.md §16 changes with the build that puts the value table in the backup, the first of the epic's builds. A10.36 gets a note that says the same.

**Pointer:** ADR `tapestry-lmdb-protocol/0001`, Decision 10, Consequences ("New debt and follow-ups") and Amendment 2, part 8; BIBLE §29.
