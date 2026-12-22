# ADR 0004 Amendment 2 and the test plan: small wording points

**Id:** 2026-12-21-sets-adr-0004-amendment-2-wording
**Type:** docs
**Opened:** 2026-12-21 (concept-sets-workspace #4, Loom A12.16.e; review round 4, non-blocking 2 and 3)
**Status:** OPEN
**Done:** —

- **Done (2026-12-22, ratified by David with "for example" at review round 4's gate): the focus bullet** (`engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md`, Amendment 2, the sixth bullet). Its rule is exact: focus on an element as a render is drawn, and on none once it's committed. But the sentence after it can read as a complete list: "That element may be in the panel or the card, or it may be one of the row's own controls, its name or a tag's ×". The code counts any focused element the commit takes away, anywhere on the page (`ui/src/pages/explorer/useWorkspaceChange.js:215`). Fix: "That element may be anywhere, for example …".
- **NewSetForm's file note** (the same ADR, Implementation notes, `NewSetForm.jsx`). It credits Amendment 2 with the form calling `onSending(false)` as it unmounts, but no bullet of Amendment 2 says so. The fifth bullet only assumes it. Fix: say it in the fourth bullet, where `held` is.
- **The test plan** (`engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md`, review round 2's harness paragraph). It still describes the harness's `closest('.explorer-set-list-under')` answer in the present tense, then adds "(dropped in review round 3 …)". Fix: put it in the past tense.

**Pointer:** `engineering-team/reviews/concept-sets-workspace/4-sets-workspace-changes.md` (round 4, non-blocking 2 and 3)
