# The graph operations catalog's backup and restore rows still say "New", though both operations are built

**Id:** 2026-12-09-catalog-backup-restore-today-stale
**Type:** docs
**Opened:** 2026-12-09 (story test-suite-hermeticity #5, ADR test-suite-hermeticity/0003 Consequences)
**Status:** OPEN
**Done:** —

In `docs/GRAPH_OPERATIONS_CATALOG.md` §8 Lifecycle, the Today column is out of date for two rows:
- `backup` says "New. `bin/backup.js` doesn't back up Neo4j."
- `restore` says "New. The second brain's `restore-brain` restores only its own export."

Both are built, at `POST /api/tapestry/lifecycle/backup` and `POST /api/tapestry/lifecycle/restore` (ADR `graph-operations-foundation/0002`). Story test-suite-hermeticity #5 added rows beside them for `list-backups`, `download-backup` and `upload-backup`, from the same ADR. It left these two cells alone, as out of its scope.

The fix: say "Built", naming the two routes and the ADR, as the `seed-firmware` and `status` rows do. Check each row's "Takes → returns" against its declaration while there. `backup` takes `note?`, not `target?`. `restore` answers a report (`restored`, `safetyBackup`, the graph's counts and more), not only "restored".

**Pointer:** `src/operations/catalog/lifecycle/backup.js`, `restore.js`; `engineering-team/decisions/graph-operations-foundation/0002-backup-and-restore-the-whole-instance.md`
