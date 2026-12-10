# Branch-scope guards outlive their branch: PS16 and LC1 failed every later branch that touches the container

**Id:** 2026-12-09-branch-scope-guards-outlive-their-branch
**Type:** meta
**Opened:** 2026-12-09 (dlist-watchlist #5, its PR's CI)
**Status:** DONE
**Done:** 2026-12-09, TapestryProtocol/tapestry#295: PS16 removed and LC1's diff half removed, at the owner's word

Stories graph-operations-first-slice #68 (PS16, `test/operations/paths-from-settings.test.js`) and #70 (LC1, `test/operations/listen-host-and-local-trust.test.js`) each pinned "this story changes no container file, nor the rules' or firmware's" by diffing the branch against its merge-base with staging. Both merged into staging on 2026-12-09. From then on the same diff judged every later branch: dlist-watchlist #5's PR, which adds `[program:auto-adopt]` to `docker/supervisord.conf`, failed both in CI. Locally neither suite was in that story's scoped gate, since both arrived with the merge of staging just before the PR.

A check of what one branch must not touch is a review-time check, not a test that stays in the suite after the merge. Fix shape for the Tester's role: pin "this story doesn't change X" in the review (or in a test that names its own commits), never as a diff against the base in a suite that keeps running. The owner chose to retire both checks in #295 (PS16 whole; LC1 keeps its naming check), with a note in each story's test plan.

**Recurred:** 2026-12-10. Story graph-operations-first-slice #71 (`test/operations/run-from-checkout.test.js`), written the day this entry opened, carried two more: RG1 (no change under `src/` and six other folders) and RC5 (no change to `setup/neo4jConstraintsAndIndexes.sh`). RG1 failed the next branch that changes `src/`. Both are retired, with `71-run-from-a-checkout.test-plan.md` § Retired. A suite that diffs against `origin/staging` is the sign to look for.

**Pointer:** `engineering-team/stories/graph-operations-first-slice/68-paths-from-settings.test-plan.md` and `70-listen-host-and-local-trust.test-plan.md` (§ Retired); PR #295's first CI run, 48455894069.
