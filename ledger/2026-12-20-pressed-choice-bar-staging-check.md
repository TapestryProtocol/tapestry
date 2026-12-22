# Story 10's check by eye on staging, a pressed choice's count bar in Light and in Dark, is owed after its merge

**Id:** 2026-12-20-pressed-choice-bar-staging-check
**Type:** cleanup
**Opened:** 2026-12-20 (`tapestry-explorer-read` #10, review round 1, finding 4)
**Status:** DONE
**Done:** 2026-12-20, by the records PR after TapestryProtocol/tapestry#533; the result is in the story's Deviations

Story `tapestry-explorer-read` #10 reads Done at its review, but its fourth criterion can only be checked after the merge to `staging`: a pressed choice held while its count reads shows its bar, seen in Light and in Dark. No review round can make that check, because the Reviewer has no browser.

**How:** on `https://staging.brainstorm.world/explorer`, signed in as an owner or admin, open the Nodes tab. Hold a `graph/list-nodes` count request by wrapping `window.fetch` in the tab, and press "All" (or a label button) while its count reads. Measure the bar's `span` and the button with `getComputedStyle(...).backgroundColor`: the pressed ground is rgb(240, 241, 239) in Light and rgb(42, 52, 65) in Dark, and the bar should read rgb(255, 255, 255) and about rgb(21, 28, 41). Then check that an unpressed choice's bar looks as before. The test plan's "Manual verification" section has the details.

OPEN.md row `2026-12-20-nodes-validation-close-awaits-staging` asks, among other things, for "All"'s skeleton bar while its count reads, by eye in Light and in Dark. PR #527 is already on `staging` (this story's branch was cut from its merge, `57dbb69c2`), so one look on staging after this story's merge can answer both rows.

**Fix shape:** make the check, tick the story's fourth criterion and record what was seen in its Deviations, then close this row in the same pull request.

**Pointer:** `engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.test-plan.md` § Manual verification.
