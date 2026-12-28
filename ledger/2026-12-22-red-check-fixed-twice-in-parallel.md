# A shared red check was fixed twice in parallel, twice in two days, each pair taking the same story number

**Id:** 2026-12-22-red-check-fixed-twice-in-parallel
**Type:** meta
**Opened:** 2026-12-22 (review round 2 of story `test-suite-hermeticity` #9, Harness friction)
**Status:** OPEN
**Done:** —

**What happened.** A flaky stack-free check turns any pull request's CI red, so every session that sees it may start a fix. Twice, two sessions did:
- **CI17g,** 2026-12-21: two branches, each with story `test-suite-hermeticity` #7 and ADR 0005. One was found only after its review; the owner kept PR #545 and dropped the other.
- **CF18,** 2026-12-22: story #9 on `fix/cf18-growth-before-answer` and on `fix/cf18-grows-before-the-last-read`, branched from staging 11 minutes apart (02:54 and 03:05 UTC). Neither was pushed until a pull request was due, so each session's checks of open pull requests, remote branches and staging's ledger found nothing, before each gate. The reviewer of `fix/cf18-grows-before-the-last-read` found the other branch among the repo's local branches. The owner kept `fix/cf18-growth-before-answer`; the other was set aside after its review.

Each duplicate cost a whole story cycle, and each pair took the same story number.

**Why the checks missed it.** Nothing records a claim on a red check until a pull request or a pushed branch exists, and both can come hours in. Every worktree shares one repository, so `git branch --list '*<test id>*'` shows every session's local branches, but no workflow step asks for it, nor for a look at other sessions' titles.

**Fix direction (not done).** Make the claim early and visible: for example, file the red check's ledger row first, in a pull request of its own, before any fix; and have intake's check for parallel work list local branches and open sessions as well as pull requests and remote branches. Related rows: `2026-11-08-parallel-stories-clash-in-shared-files`, `2026-12-13-parallel-stories-clash-on-adr-numbers`.

**The same gap with a book close, 2026-12-26 (book `node-reduction-verdict`, audit § 7 F13).** Two sessions wrote the close of one book at the same time, each at the owner's word. Their pull requests opened ten minutes apart: TapestryProtocol/tapestry#656 at 03:22 UTC, and #657 at 03:32. #656 merged first, and #657 then conflicted in six files. It cost a second close, a full CI run and a rework. The second session had looked at the open pull requests when it began, and didn't look again right before it opened its own, when #656 was already there.

**Pointer:** `engineering-team/reviews/test-suite-hermeticity/9-growing-file-never-arrives-whole.md` (Round 2, Harness friction); ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole` (A second fix, set aside).
