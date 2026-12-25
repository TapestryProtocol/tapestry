# Validation sorts and counts every row again with each answer, which would be slow on a very large graph

**Id:** 2026-12-25-validation-recounts-every-row
**Type:** refactor
**Opened:** 2026-12-25 (the review of graph-health-overview #3)
**Status:** OPEN
**Done:** —

While the whole graph's Health Audit checks its words, 100 a request, `statusOf` rebuilds and sorts every row at each answer, on "Node Status" and on "Overview". Timed in Node, without drawing: 3,253 words, about the size of david.tapestry.ninja, took 0.17 s in all, 27 ms at most at a time. 20,000 words took 7.9 s in all, spread over 200 answers. The time grows roughly with the square of the number of words. No instance is near that size today.

The rows and their order don't depend on validation until it ends, so they could be built once, and each answer could change the counts alone.

**Pointer:** `src/lib/explorerNodeStatus.js` (`statusOf`, `rowsOf`); `engineering-team/reviews/graph-health-overview/3-node-status-on-the-overview.md`, finding 2
