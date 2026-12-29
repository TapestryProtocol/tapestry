# A report its author deleted stays in the graph: every path that writes `REPORTS` only adds

**Id:** 2026-12-29-deleted-reports-stay-in-graph
**Type:** bug
**Opened:** 2026-12-29 (an author's NIP-09 request to `wss://wot.grapevine.network`)
**Status:** OPEN
**Done:** —

**What was seen.** An author deleted two kind 1984 reports with a signed kind 5. On 2026-12-29 that kind 5 was sent to tapestry.brainstorm.world and tags.brainstorm.world, and both relays dropped the reports. Nothing in the code then takes the matching `REPORTS` relationships out of Neo4j. This was read in the code; neither instance's graph was queried.

**Where the code only adds:**
- **Reconciliation.** All five scripts (`reconciliation.sh`, `reconcileAll.sh`, `reconcileAuthor.sh`, `reconcileRecent.sh`, `reconcileNetwork.sh`) mark the reports phase append-only and set `REPORTS_DELETED=0`. Follows and mutes each have a `…ToDeleteFromNeo4j` Cypher file; reports have none.
- **Live updates.** `processReports` in `src/pipeline/stream/redis-consumer.js:95` says "never deletes". The consumer handles kinds 3, 10000 and 1984, so it ignores a kind 5.

**Impact.** The report still counts. `src/algos/reports/calculateReportScores.sh`, `src/algos/follows-mutes-reports/calculateVerifiedReporterCounts.sh` and `src/algos/personalizedGrapeRank/ensureRawDataCsv.sh` all read `REPORTS`, so a withdrawn report can go on lowering someone's scores.

**Fix shape.** Not designed. Three things to settle:
- **The relationship doesn't say which event it came from.** Reconciliation keys it by reporter, report type and reported person, and stores no event id. By the time a kind 5 is handled the report may be gone from the relay, so its id leads nowhere. Storing the event ids on the relationship would fix that for new reports.
- **Several reports can share one relationship.** It should go only when the last of them is deleted.
- **"Not on the relay" isn't "deleted".** Removing every relationship that has no stored report would also remove ones made locally, or whose events a wiped relay lost, which BIBLE §30 forbids. The removal needs the author's deletion as its reason.

Reports deleted before the fix need a one-off clean-up.

**Pointer:** `src/pipeline/reconciliation/reconciliation.sh:293`; `src/pipeline/stream/redis-consumer.js:95`; OPEN.md row `2026-12-29-wot-deletions-do-not-travel` (the deletion often never reaches the instance at all)
