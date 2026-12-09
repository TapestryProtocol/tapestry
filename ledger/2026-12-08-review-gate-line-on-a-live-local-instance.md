# A Reviewer on a Mac whose local stack is a live instance can't give the gate line the review workflow asks for

**Id:** 2026-12-08-review-gate-line-on-a-live-local-instance
**Type:** meta
**Opened:** 2026-12-08 (tapestry-lmdb-protocol #5, review round 1, Harness friction 1)
**Status:** OPEN
**Done:** —

The review workflow asks the Reviewer to quote `npm run gate:status`. On this Mac the local container is the agent-memory instance, and the full `npm test` writes to it live, so it must not run. Reviews here run scoped suites through a safe wrapper (stub `curl` and `docker` first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints), and no document names that as the substitute.

Name the substitute in `engineering-team/workflows/5-review.md`, or say that CI's run on the PR is the gate of record when the local stack is a live instance.

**Pointer:** `engineering-team/workflows/5-review.md`; `engineering-team/reviews/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`, § Harness friction.
