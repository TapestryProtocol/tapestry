# After a review passes, nothing bounds the fix rounds that follow, and story 3 of the firmware safety switch ran ten more

**Id:** 2026-12-22-pass-rounds-have-no-stop
**Type:** meta
**Opened:** 2026-12-22 (book close `firmware-safety-switch`, retro F1)
**Status:** OPEN
**Done:** —

**What was seen.** Story firmware-safety-switch #3 (Loom A12.15.c) first passed review at round 3. It then ran ten more rounds before its PR, 13 in all.
- At each PASS the gate offered "Fix findings first" beside going on, and the owner chose it, as the owner prefers.
- Each fix round was then reviewed afresh, and each review found new small findings: in the fix round's own new code or prose, in cases the earlier rounds hadn't probed, or in code from before the story.
- Round 5 asked for changes, for two regressions a fix round made. The other nine passed.
- The owner ended it with "Yes, open its PR after round 13". Its last four findings went to ledger rows.
- The book before this one, `tapestry-explorer-concept-headers-only`, ran seven rounds. Its retro (audit § 7 F7) declined a harness change: the reviewers did what the harness asks.

**Why it matters.** A PASS round re-derives what it checks, so a later round can always find something. With no stop, the rounds end only when the owner steps in. Each costs a full review and a fix, and the regressions in round 5 came from a fix round itself.

**Fix shape, for the owner to pick:**
- (a) From the second PASS on, the gate's first offer is "Open the PR; the findings go to ledger rows", and "Fix findings first" stays as the second.
- (b) After a PASS, a fix round's review checks only the fixes and their tests, and lists anything else it finds for a row instead of the round.
- (c) No change: the owner's "Fix findings first" stays the default, and the owner ends the rounds, as here.

(a) and (b) touch harness-definition paths (`.claude/commands/review-changes.md`, `engineering-team/workflows/5-review.md`), so either owes a CHANGELOG row.

**Ports to Direction mode:** no. Its stopping rule ends the story at a PASS.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`, rounds 3 to 13; `engineering-team/audits/firmware-safety-switch/audit.md` § 7 F1.

**Recurred 2026-12-22 (book `concept-sets-workspace`, audit § 7 F2).** Story concept-sets-workspace #3 first passed at round 4 and ran five more rounds. Rounds 5 and 6 asked for changes, each for a regression the fix round before it made in the count's hint: a flash for one frame, then a hint lost to keyboard focus in Safari. Rounds 7 to 9 passed, with three, one and no findings. As in the first case, the owner chose "Fix findings first" each time. Stories 4, 5 and 6 of the same book stopped at their first PASS, their last findings going to ledger rows or into a wording fix.
