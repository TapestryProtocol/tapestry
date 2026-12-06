# Story dlist-watchlist #1's live check (`add-to-concept --tolerate` through the external CLI on a scratch stack) never ran

**Id:** 2026-12-06-dlist-1-live-check-not-run
**Type:** feature
**Opened:** 2026-12-05 (book dlist-watchlist, story 1's review, round 2)
**Status:** OPEN
**Done:** —

**What's missing.** The test plan's AC5 live check: an admin agent with its own key, through the external CLI, on a scratch stack. The steps:
- add another author's item that lacks a required field to a concept, refused without `--tolerate` and added with `--tolerate true`;
- read the entry back with `graph history --node <concept>`;
- import the item's letter again and confirm that the membership and the owner's section stay.

No scratch stack booted on the MacBook Air on 2026-12-05:
- the image lacks `ioredis` (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`);
- a second boot, borrowing the shared stack's package volume read-only, timed out in the firmware install under load;
- by then the shared stack held about 5 GiB of Docker's 5.8 GiB.

The Reviewer's stack-free probe XT1 passed the steps and the review passed on it (round 2), so this isn't blocking. It is the one part of the story nothing has run against Neo4j, nginx and the relay.

**Fix shape.** Run the steps once a scratch stack boots: the stale-image row's `npm ci` workaround, with the shared stack quiet. The record from 2026-12-05 is in the worktree's ignored `tmp/live-check-dlist-1/`: throwaway keys, the peer's signed item, setup and CLI scripts. Or run them on staging, with the owner's OK, since staging is shared. Close this row with the run's record.

**Pointer:** `engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.test-plan.md` (AC5's live check); the review's round 2, `engineering-team/reviews/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`.
