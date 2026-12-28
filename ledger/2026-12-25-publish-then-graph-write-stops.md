# A write that publishes to the relay and then writes the graph can stop between the two

**Id:** 2026-12-25-publish-then-graph-write-stops
**Type:** cleanup
**Opened:** 2026-12-25 (PR #633)
**Status:** OPEN
**Done:** —

`create-element`, `create-concept`, `save-schema`, `set-b-tag`, `fork-node`, `reconcile-primary-property`, `migrate-primary-property-ztags`, `enumerate`, `link-concepts`, `set-json-tag` and the zip import publish an event to the local relay and then write the graph in one or more statements. Nothing joins the steps. When the relay or Neo4j stops answering between two of them, the relay holds an event the graph lacks, or the graph holds part of the write: a node without its new tags, or an element without its link to the concept. The route answers with an error, and the zip import lists the item as failed, but neither says which steps were done.

Every lock is checked before the first step, so a write that stops half way has already passed them.

The fix: each of these routes runs its graph statements in one transaction, as `event-update` does, and a failure after the publish says that the relay has the event. `POST /api/neo4j/event-update` then brings the node level with the relay. A test stops the stand-in graph after the publish and checks the answer and the graph, for each route.

**Pointer:** `src/api/normalize/index.js` (`importEventDirect`, `handleCreateElement`, `handleCreateConcept`, `handleSaveSchema`, `handleSetBTag`, `handleForkNode`, `handleReconcilePrimaryProperty`, `handleMigratePrimaryPropertyZTags`, `handleEnumerate`, `handleLinkConcepts`, `handleSetJsonTag`); `src/api/io.js` (`handleImportExecute`); `engineering-team/decisions/firmware-safety-switch/0006-internal-install-mark-and-write-routes.md`
