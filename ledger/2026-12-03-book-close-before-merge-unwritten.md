# Book Close step 9 retires only merged epics, but two books have now closed on their unmerged feature branch, as lint L2 forces

**Id:** 2026-12-03-book-close-before-merge-unwritten
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro)
**Status:** OPEN
**Done:** —

**What was seen.** `engineering-team/workflows/6-book-close.md` step 9 runs the epic close-out only for epics "whose branch has merged to the shared line", and says an epic deliberately left Active is recorded in the audit instead. Harness-lint L2 requires that a Closed book lists only Done epics. So a book whose work is complete but whose pull request hasn't merged has two choices the workflow doesn't name: wait to close, or close on the feature branch and retire the epic early, so the code and its close reach `staging` in one merge.

`test-gate-speed` (2026-11-22) took the second and recorded why in its audit § 5, with row `2026-11-22-gate-speed-close-awaits-staging` tracking the merge. `publish-switch` (2026-12-03) followed it as "house precedent". Both worked. But the precedent lives in one audit's prose, and the step's text still reads as forbidding it.

**Fix shape.** One sentence in step 9: a book may close on its unmerged feature branch when the code and the close will merge together; the epic is then retired in the same close, and a `cleanup` row tracks the merge (as `2026-11-22-gate-speed-close-awaits-staging` did). Harness-definition path, so the change owes a CHANGELOG row.

**Recurred 2026-12-20 (book `tapestry-explorer-nodes-validation`, audit § 5 and § 7 F1).** This is the third close on an unmerged feature branch: `feat/explorer-nodes-validation`, with no pull request yet. The epic was flipped Done to satisfy L2, and row `2026-12-20-nodes-validation-close-awaits-staging` tracks the merge, as before. The step's text still reads as forbidding it.

**Recurred 2026-12-20 (book `node-reduction-checklist`, audit § 5 and § 7 F3).** This is the fourth close on an unmerged feature branch: `feat/explorer-node-reduction-tab`, on this machine only, not pushed, with no pull request. The epic was flipped Done and its folders moved under `done/` to satisfy L2. Row `2026-12-21-node-reduction-close-awaits-staging` tracks the merge.

**Recurred 2026-12-24 (book `graph-health-audit`, audit § 5 and § 7).** Another close on an unmerged feature branch, `claude/youthful-cori-vtauec`, pushed. The epic was flipped Done to satisfy L2 and its folders left in place. Row `2026-12-24-json-schemas-audit-close-awaits-staging` tracks the merge.

**Ports to Direction mode:** yes. The completion judge's offer and the close happen on the feature branch there too.

**Pointer:** `engineering-team/workflows/6-book-close.md` step 9; `engineering-team/audits/test-gate-speed/audit.md` § 5 (epic close-out); `engineering-team/audits/publish-switch/audit.md` § 5 and § 7; row `2026-12-03-publish-switch-close-awaits-staging`.
