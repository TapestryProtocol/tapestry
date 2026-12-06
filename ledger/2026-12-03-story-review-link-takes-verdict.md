# Filling in a story's "Review:" link wrote the verdict into it, and lint L14 failed the gate a round later

**Id:** 2026-12-03-story-review-link-takes-verdict
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro; publish-switch #1 review round 2, harness friction 1)
**Status:** OPEN
**Done:** —

**What was seen.** The round-1 review commit of publish-switch #1 (`d10683115`) filled in the story's "Linked artifacts → Review" line as ``- Review: `…/1-owner-publish-switch.md` (round 1: CHANGES_REQUESTED — the publish-policy docs contradict the code)``. That matches harness-lint L14 (verdict vocabulary in a judge-read artifact, ADR `harness-gate-integrity/0002`), so `harness-lint`, and with it the required CI `npm test`, went red. Round 2 found it and made it its only blocker; round 3 was a one-line fix. A whole review round went to bookkeeping.

**Why it happened.** `engineering-team/templates/user-story.md:33` says only "Review: (filled in after Review phase)". Neither `roles/reviewer.md` nor `workflows/5-review.md` § "On PASS" says the line must carry no verdict or round text. The ADR template warns about L14 in its Context section; the story template doesn't.

**Fix shape.** Change the template line to "Review: `<path>` (the path only: no verdict or round text, L14)", and add one sentence to `workflows/5-review.md` where it describes filling in the link. Optionally run `bash scripts/harness-lint.sh` as part of every review commit, not only the full gate. Harness-definition paths, so the change owes a CHANGELOG row.

**Ports to Direction mode:** yes, and it matters more there: Direction's blinding rules are what L14 protects.

**Pointer:** `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` round 2 § Blocking 1 and § Harness friction 1; commits `d10683115`, `a3ecd7c98`; `engineering-team/audits/publish-switch/audit.md` § 7.
