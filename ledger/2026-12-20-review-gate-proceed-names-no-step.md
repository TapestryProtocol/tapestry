# After CHANGES_REQUESTED, the review gate asks only "Proceed?", so an answer that names the wrong next step can't be told from a yes

**Id:** 2026-12-20-review-gate-proceed-names-no-step
**Type:** meta
**Opened:** 2026-12-20 (book close `tapestry-explorer-nodes-validation`, retro F3)
**Status:** OPEN
**Done:** —

`.claude/commands/review-changes.md:30` ends every review with one question for both verdicts: "Review complete. Verdict: <PASS|CHANGES_REQUESTED>. Proceed?" On PASS, "proceed" means the deploy chain or the book's close. On CHANGES_REQUESTED, it means going back to `/implement-feature` with the asks (the same file, a few lines on). The question names neither.

**Seen once.** In story `tapestry-explorer-validation` #1, round 2's verdict was CHANGES_REQUESTED, and the owner answered "Yes, enter Review", a step that was not next. The session took it as "proceed with the fixes". It said so, made the fixes tests-first, then asked the Implementation gate again, where the owner gave the same answer, this time correctly. No harm was done, but the session had to guess. An answer to a question that names no step can't be checked against one.

**Fix shape:** have the gate name its next step for each verdict. On CHANGES_REQUESTED: "Review complete. Verdict: CHANGES_REQUESTED. Back to Implementation with these asks?" On PASS, the step it already offers: the deploy chain, or `/close-book` when the book looks complete. `.claude/commands/review-changes.md` is a harness-definition path, so the change owes a CHANGELOG row. `workflows/5-review.md` holds no gate question, so nothing else moves.

**Ports to Direction mode:** no. The Director answers gates by rubric, so the question's wording doesn't steer it.

**Pointer:** `.claude/commands/review-changes.md:30`; audit `engineering-team/audits/tapestry-explorer-nodes-validation/audit.md` § 7 F3.
