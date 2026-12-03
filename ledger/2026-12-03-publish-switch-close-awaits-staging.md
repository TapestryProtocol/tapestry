# The publish-switch book closed on its unmerged branch, with two checks still owed before the G6.7 pull request merges

**Id:** 2026-12-03-publish-switch-close-awaits-staging
**Type:** cleanup
**Opened:** 2026-12-03 (publish-switch book close)
**Status:** OPEN
**Done:** —

Both stories landed on `G6.7-owner-publish-switch`, which is meant to reach `staging` as one pull request for Loom G6.7 (epic file). The book closed on that branch, before the merge, as `test-gate-speed` did (row `2026-12-03-book-close-before-merge-unwritten`). Until the merge, a session reading `staging` sees no book, no epic and no switch. When this row was written no pull request was open and the branch had no CI run.

Before or at the merge:
- **CI's `stack-free` must pass on the branch.** The eight `operations/export/*` suites couldn't run locally (`micromark` is missing from the borrowed `node_modules`). They exercise `src/operations/catalog/export/nostr.js`, which this book changed (one reason string), and the policy reader. Neither review could verify them locally (review #1, non-blocking 7).
- **A restore smoke on a launcher brain** (optional, review #1 non-blocking 6). AC-2's "survives a launcher restore" is covered only by where the value lives (`settings.json` on the `data` volume), not by a drill. Turn the switch on a throwaway brain, restore it, read `GET /api/publish-policy` (`source: "owner"`).

Then set this row DONE with the merge commit.

**Pointer:** `engineering-team/audits/publish-switch/audit.md` § 5 and § 6; `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` round 1, non-blocking 6–7.
