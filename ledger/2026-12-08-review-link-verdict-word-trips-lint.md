# The review workflow doesn't say to keep the verdict out of a story's Review link, and writing it there fails harness-lint L14

**Id:** 2026-12-08-review-link-verdict-word-trips-lint
**Type:** meta
**Opened:** 2026-12-08 (firmware-from-file #1, review round 2)
**Status:** OPEN
**Done:** —

After round 1 of firmware-from-file #1's review, the story's linked-artifacts line was filled in as `- Review: <path> (round 1: CHANGES_REQUESTED)`. Harness-lint rule L14 forbids gate verdicts in judge-read artifacts such as stories (ADR harness-gate-integrity/0002), so the branch carried a failing `harness-lint` suite until the PASS commit cut the line back to the path.

`engineering-team/workflows/5-review.md` and the `/review-changes` command both say to "link the review back into the story". Neither says the link must be the path alone.

**Fix shape:** one sentence in the review workflow and the command — "the path only; the verdict lives in the review" — or a template line in the story template's Linked artifacts.

**Pointer:** `engineering-team/workflows/5-review.md`; `.claude/commands/review-changes.md`; `scripts/harness-lint.sh` (L14)
