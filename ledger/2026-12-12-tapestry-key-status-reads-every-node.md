# The Tapestry LMDB's cache counts read every node in the graph, so the Dashboard's tapestry key card can fail to show on a large instance

**Id:** 2026-12-12-tapestry-key-status-reads-every-node
**Type:** bug
**Opened:** 2026-12-12 (production's Tapestry LMDB build, OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json`, TapestryProtocol/tapestry#428)
**Status:** OPEN
**Done:** —

**What was seen.** `GET /api/tapestry-key/status` is slow on the instances with a trust pipeline. Through the public address on 2026-12-12:
- production (4.66M nodes) answered nginx's 504 after 60 s at about 21:59 UTC, then 200 in 14.4 s when asked again;
- at 23:42 UTC, staging (3.9M nodes) took 12.9 s and production 14.8 s.

**Why.** The route answers with `readTapestryKeyCounts` in `src/api/tapestry-key/index.js`. It runs `MATCH (n) WHERE n.uuid IS NOT NULL OR n.id IS NOT NULL`, which names no label, so Neo4j reads every node. It answers only 3,621 nodes on production and 3,910 on staging. Then it reads those nodes' keys a second time and looks each one up in the store. `lifecycle status`'s cache part calls the same function (`src/operations/catalog/lifecycle/status.js`). There it runs inside the container, with no nginx in front, so it answers, slowly.

**What it breaks.** The Dashboard's tapestry key card (`ui/src/pages/Dashboard.jsx`) fetches this route when it loads, and renders nothing until the route answers (`if (!status) return null`). A 504 page isn't JSON, so the card stays empty, and its own error line never shows either. So on production the card, with its Derive All button, can fail to appear at all. It also can't be relied on for the seven derive-all calls it would send through the same nginx.

**Also seen.** The card shows Derive All whenever `lmdb.missing` is above 0. That count includes every addressed node, and tags have no deriver. So the button stays even when every node a deriver builds is built: 3,105 missing on production and 3,361 on staging, after their 2026-12-12 builds. derive-status (`GET /api/tapestry-key/derive-status`) counts only the nodes the derivers build. At 23:43 UTC it answered in 0.9 s on staging and 0.4 s on production. The route is a public read, so any visitor's request runs the full scan.

**Fix shape, not decided.** Some options:
- start the count from labels or an index, so it doesn't read every node: the `tapestry_node_uuid` index covers `TapestryNode(uuid)` (`src/lib/tapestry-node-index.js`), and the uniqueness rule `nostrEvent_id` covers `NostrEvent(id)` (`setup/neo4jConstraintsAndIndexes.sh`);
- have the card read derive-status, or a cheaper count, and show an error rather than nothing;
- show Derive All only when derive-status has underived nodes.

The cache part's meaning, a count of every addressed node (story graph-operations-foundation #7), stays as it is unless the owner decides otherwise.

**Pointer:** `src/api/tapestry-key/index.js` (`readTapestryKeyCounts`, `handleStatus`); `ui/src/pages/Dashboard.jsx` (the tapestry key card's `fetchStatus` and its render conditions); OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json` ("Resolved", the Dashboard bullet); the main checkout's `tmp/production-lmdb-build/`.
