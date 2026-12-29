# A Reviewer on a Mac whose local stack is a live instance can't give the gate line the review workflow asks for

**Id:** 2026-12-08-review-gate-on-live-instance
**Type:** meta
**Opened:** 2026-12-08 (tapestry-lmdb-protocol #5, review round 1, Harness friction 1)
**Status:** OPEN
**Done:** —

The review workflow asks the Reviewer to quote `npm run gate:status`. On this Mac the local container is the agent-memory instance, and the full `npm test` writes to it live, so it must not run. Reviews here run scoped suites through a safe wrapper (stub `curl` and `docker` first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints), and no document names that as the substitute.

Name the substitute in `engineering-team/workflows/5-review.md`, or say that CI's run on the PR is the gate of record when the local stack is a live instance.

**Recurred 2026-12-28 (story `concept-graphical-view` #2), at implementation.** `engineering-team/workflows/4-implementation.md`
(steps 1 and 7) and the story's own test plan say to run `npm test`, and neither says that it must not run on this Mac. The
Implementer started it from a worktree and stopped it after 9 minutes, on finding this row. The worktree had no `node_modules`,
so the suites had no database driver, none of the 19 that had started names the instance's address, and its web log shows no
request from then. Nothing is known to have been written. The fix has to reach `4-implementation.md` too, or, better, `npm test` itself: it
could refuse to start while a local instance answers, unless told otherwise.

**Pointer:** `engineering-team/workflows/4-implementation.md`; `engineering-team/workflows/5-review.md`; `engineering-team/roles/reviewer.md`; `engineering-team/reviews/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`, § Harness friction.
