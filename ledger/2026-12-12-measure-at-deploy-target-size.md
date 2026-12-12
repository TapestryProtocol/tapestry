# A read whose cost grows with the graph was measured only at the owner's size, and passed review; staging is 132 times larger

**Id:** 2026-12-12-measure-at-deploy-target-size
**Type:** meta
**Opened:** 2026-12-12 (tapestry-explorer-nodes #1, after staging; TapestryProtocol/tapestry#409, reverted by #411)
**Status:** OPEN
**Done:** —

The Nodes table's read, `graph list-nodes`, works out, sorts and collects every matching node for each page. Its ADR (tapestry-explorer-nodes/0001) set Decision 8's measure at "the owner's instance", the PRD's term: 29,320 nodes, plus one run at 100,000. The measure passed there: every call answered within 2 s cold. Both review rounds then passed.

Staging holds 3,883,472 nodes, all of them TapestryNodes, because every node-making statement keys its node (`src/lib/tapestry-key-cypher.js`). 3,138,796 of them are web-of-trust `NostrUser` nodes. Signed in on staging, the read did not answer within 15 seconds. On the owner's yes, #409 was reverted by #411.

Nothing in the architecture or review workflow asks how large the graphs a change deploys to are. Staging and production carry Brainstorm's web-of-trust graph, whatever one owner's instance holds.

Fix shape: when a read's cost grows with the graph, the Architect's measure covers the deploy targets' size, from a read-only count on the target or a seed of that size. The Reviewer checks that it did before a PASS. That means a line in `engineering-team/workflows/2-architecture.md` and `5-review.md`, or in the ADR template's measure section.

**Pointer:** `engineering-team/reviews/tapestry-explorer-nodes/1-the-nodes-table.md` § "After staging (2026-12-12)"; the main checkout's `tmp/a11-14-staging/`.
