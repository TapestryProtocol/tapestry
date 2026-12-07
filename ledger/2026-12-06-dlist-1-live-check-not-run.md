# Stories dlist-watchlist #1's, #2's and #3's live checks (`add-to-concept --tolerate`, `update-node` on a node kept beside, then `list-misfits`, through the external CLI on a scratch stack) never ran

**Id:** 2026-12-06-dlist-1-live-check-not-run
**Type:** feature
**Opened:** 2026-12-05 (book dlist-watchlist, story 1's review, round 2)
**Status:** OPEN
**Done:** —

**What's missing.** The test plan's AC5 live check: an admin agent with its own key, through the external CLI, on a scratch stack. The steps:
- add another author's item that lacks a required field to a concept, refused without `--tolerate` and added with `--tolerate true`;
- read the entry back with `graph history --node <concept>`;
- import the item's letter again and confirm that the membership and the owner's section stay.

Story dlist-watchlist #2's check joins it (its test plan, AC5; its review, 2026-12-05). After the tolerated add, the same agent:
- gives the item its missing field with `graph update-node --node <item> --fields '{"description": "…"}'`, and the concept then judges it fitting;
- makes a partial fix of a second misfit, refused without `--tolerate` and saved with `--tolerate true`;
- reads both back with `graph history --node <item>` and `--node <concept>`;
- confirms the item's letter, its tags and json tag, is unchanged, and that the re-import above keeps the fix.

Story dlist-watchlist #3's check joins it too (its test plan, the live check; ADR dlist-watchlist/0003, Consequences; its review, 2026-12-06). On the owner's rabbit breed:
- `graph list-misfits --concept 5cad8c24-77e3-4f93-bfa9-b501b2ceff64` names Dutch, with its missing description, and not Belgian Hare;
- fix Dutch with `graph update-node`;
- list again: Dutch is gone.

That run is also the first time the new batch read in `_memberships.js` (`nodesWithJson`, the review's U2) runs on a real Neo4j: so far it has run only on the test suites' fake graph.

No scratch stack booted on the MacBook Air on 2026-12-05:
- the image lacks `ioredis` (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`);
- a second boot, borrowing the shared stack's package volume read-only, timed out in the firmware install under load;
- by then the shared stack held about 5 GiB of Docker's 5.8 GiB.

The Reviewer's stack-free probe XT1 passed the steps and the review passed on it (round 2), so this isn't blocking. It is the one part of the story nothing has run against Neo4j, nginx and the relay. Story 2's steps went the same way: the Reviewer's probe XT2 ran them stack-free, through the unchanged external CLI. Story 3's ran stack-free as the test XM1, through the same CLI.

**Fix shape.** Run the steps once a scratch stack boots: the stale-image row's `npm ci` workaround, with the shared stack quiet. The record from 2026-12-05 is in the worktree's ignored `tmp/live-check-dlist-1/`: throwaway keys, the peer's signed item, setup and CLI scripts. Or run them on staging, with the owner's OK, since staging is shared. Close this row with the run's record.

**Pointer:** `engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.test-plan.md` (AC5's live check); the review's round 2, `engineering-team/reviews/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`. Story 2: `engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.test-plan.md` (AC5's live check); `engineering-team/reviews/dlist-watchlist/2-fill-in-a-tolerated-item-later.md` (probe XT2). Story 3: `engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.test-plan.md` (the live check); `engineering-team/reviews/dlist-watchlist/3-list-a-concepts-misfits.md` (AC5's live check).
