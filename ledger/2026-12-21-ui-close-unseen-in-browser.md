# Two Explorer books closed the same day with nobody having seen the feature in a browser, and nothing in the human-gated flow asks for that look before the close

**Id:** 2026-12-21-ui-close-unseen-in-browser
**Type:** meta
**Opened:** 2026-12-20 (book close `node-reduction-checklist`, retro F7)
**Status:** OPEN
**Done:** —

**What was seen.**
- **`tapestry-explorer-nodes-validation`** closed on 2026-12-20 with its Light and Dark check by eye unmade. Story criterion 5 asked for it, and every review round listed it as still open. Its audit's § 7 F6 declined it as a harness change: the Reviewer agent has no browser by design, so "the check belongs to the session that drives one". Its cleanup row `2026-12-20-nodes-validation-close-awaits-staging` carries the look.
- **`node-reduction-checklist`** closed the same evening, and again nobody had seen the tab. The local instance on the owner's Mac runs its own built image, not the feature branch. The Reviewer has no browser, and the session that drives one didn't make the check before the close either. Its cleanup row `2026-12-21-node-reduction-close-awaits-staging` carries it.

**Why it matters.**
- The Explorer's design guides bind at review, but each review reads the look only from code and render tests. An Explorer review can't catch a wrong colour in Dark, a fold that overflows when narrow, or a disabled button that doesn't read as disabled.
- The deferral is always to "after the merge, on staging". At that point a fault costs a second pull request, and the book's audit is already written.
- Direction-mode books have put rendered-UI evidence in their frames (`live-feed`, `note-tagging-inspector`). The human-gated flow has no such default.

**Fix shapes, not decided:**
- **(a)** In `engineering-team/workflows/4-implementation.md`, for a story that changes a screen: the Implementer's session looks at it by eye before the Implementation gate, in Light and Dark, wide and narrow, and records what it saw. It uses a build served by a fake that reaches no instance, since the local stack may be precious (row `2026-11-14-harness-points-tests-at-agent-memory`).
- **(b)** Name the deferral as the rule: a UI book may close with its look unseen only when its confidence is at most medium and a cleanup row owes the look.
- **(c)** Leave it as it is, and let each cleanup row carry the look.

The owner picks. (a) and (b) touch harness-definition paths, so either owes a CHANGELOG row.

**Ports to Direction mode:** partly. A Direction frame can already demand rendered evidence. Fix (a) would make it the default in both flows.

**Pointer:** `engineering-team/audits/node-reduction-checklist/audit.md` § 7 F7; `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md` § 7 F6.

**Recurred 2026-12-22 (book `firmware-safety-switch`, audit § 4 row 12 and § 7 F4), with a reason a look on `staging` can't fix.** Story firmware-safety-switch #4's review left AC-12's Light, Dark, narrow and focus-outline checks "for the staging smoke test". The smoke test ran in Chrome as `staging`'s owner, but the new cards and the restore show only with safety off or with a firmware edit present, and neither was made on `staging` without the owner's word. So the book closed with them unseen. Story 3's looks (AC-13) were checked in a browser harness built in a scratch copy, which is the way that worked here.

**A better run, 2026-12-21 to 2026-12-25 (book `node-reduction-verdict`, audit § 7 F11).** Each of its four stories was looked at before its merge, on a local build over saved answers, a stand-in server or a scratch instance, and all four on a live instance before the close. That is fix (a), done by hand. Looking found what the suites had not: story 2's "Check again" scrolled the answer off the screen.
