# A node's JSON page still shows an offloaded `json` tag in green, and says nothing about a backup

**Id:** 2026-12-04-json-page-shows-offloaded-tag-green
**Type:** bug
**Opened:** 2026-12-04 (`tapestry-lmdb-protocol` #4, review, non-blocking 4)
**Status:** OPEN
**Done:** —

**What was seen.** Story `tapestry-lmdb-protocol` #4 made two pages read an offloaded `json` tag as a caution: the Dashboard and a node's Overview page. Each shows amber, says the JSON is in the LMDB and not in Neo4j, and says a backup doesn't carry it. Its AC3 named only those two pages.

A node's JSON page, in its Neo4j view, still shows the tag in green: "ℹ️ This tag has been offloaded to LMDB (…). The original inline value is no longer in Neo4j." (`ui/src/pages/nodes/NodeJson.jsx:419–421`). The story's test plan saw it, under "Out of scope, seen".

No instance read has an offloaded tag (BIBLE §29, "Where the instances stand"), so nobody sees it today.

**Fix shape.** When the page is next touched, give it the Overview page's colour and wording (`ui/src/pages/nodes/NodeOverview.jsx:108–123`): amber, and the line about a backup.

**Pointer:** `engineering-team/reviews/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md`, non-blocking 4; `engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.test-plan.md`, "Edge cases".
