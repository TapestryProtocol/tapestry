# The review template's "On PASS" heading makes a CHANGES_REQUESTED review read as PASS-final

**Id:** 2026-12-08-review-template-on-pass-heading-reads-as-verdict
**Type:** meta
**Opened:** 2026-12-08 (tapestry-lmdb-protocol #5, review round 1)
**Status:** OPEN
**Done:** —

The review template ends with `## On PASS (same commit)`, after `## Verdict`. `scripts/lib/review-verdict.awk` takes the last verdict-shaped token on a heading or bold line, and that heading is one. So every review that follows the template reads as PASS, whatever its verdict, and harness-lint's L1 then asks for `Status: Done` on a story whose review asked for changes.

Round 1 of tapestry-lmdb-protocol #5's review renamed the heading to `## Once it passes (same commit)` to pass lint. The fix belongs in the template: rename the heading, or move it above `## Verdict`.

**Pointer:** `engineering-team/templates/review-checklist.md:64`; `scripts/lib/review-verdict.awk`; `engineering-team/reviews/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`.
