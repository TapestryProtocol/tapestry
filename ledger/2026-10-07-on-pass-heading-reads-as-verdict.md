# The review template's "On PASS" heading is read as the verdict, so a CHANGES_REQUESTED review lints as PASS-final

**Id:** 2026-10-07-on-pass-heading-reads-as-verdict
**Type:** meta
**Opened:** 2026-10-07 (manage-treasure-map book close, retro; first seen at story 2's review 1)
**Status:** OPEN
**Done:** —

`scripts/lib/review-verdict.awk` takes the **last** `PASS` / `CHANGES_REQUESTED` token on a heading or bold line as a
review's verdict. `engineering-team/templates/review-checklist.md` ends with `## On PASS (same commit)` *after*
`## Verdict`, so a review written to the template and ending CHANGES_REQUESTED reads as PASS-final, and harness-lint L1
reports "review is PASS-final but story status is 'Approved'". manage-treasure-map #2's review 1 hit it: its commit
went lint-red until the not-applicable section was deleted (`80168e3`). Reviewers either delete the section by hand on
every CHANGES_REQUESTED, or lint lies.

**Fix shape.** Rename the template's heading so it carries no verdict token (for example `## Close-out on a pass`, as
the my-assistants reviews already did by hand), or move it above `## Verdict`; and add a lint fixture: a template-shaped
CHANGES_REQUESTED review must read `CR`.

**Third occurrence, 2026-10-09 (book `assistant-outbox-relays`, story 3 review round 2).** The reviewer ended round 2's
section with an `### On PASS` heading after a CHANGES_REQUESTED verdict; harness-lint L1 reported the story as
"PASS-final but status 'Approved'" until the heading was renamed (`### Story status and completion (round 2)`).

**Fourth occurrence, 2026-10-11 (book `duty-menus-and-self-maps`, story 2 review round 1, `72d34d23`).** A reviewer agent wrote the review to the template, so `## On PASS (same commit)` followed the CHANGES_REQUESTED verdict. The commit went lint-red (L1, "PASS-final but status 'Approved'") until the heading was renamed `## Close-out on a pass (same commit)` in the next commit.

**Pointer:** `engineering-team/audits/manage-treasure-map/audit.md` § 7.

**Another occurrence, 2026-10-28 (the review of `chore/skills-repo-nousclawds4`, a docs-lane harness fix).** A reviewer
agent wrote its round-1 CHANGES_REQUESTED review to the template, and the file read as PASS until it folded the closing
`## On PASS (same commit)` section into the verdict. Tagging-edges #5's review hit the same on 2026-10-01, before this
row was filed: its "On PASS (same commit)" heading tripped harness-lint L1, and the heading was removed.

**Another occurrence, 2026-11-05 (book `setup-create-account`, story 2's review round 1).** A reviewer agent wrote its
CHANGES_REQUESTED review to the template, and harness-lint L1 flagged the story as a missing Done flip. The reviewer kept
the On PASS items, unchecked, and moved `## Verdict` below them, which made the lint clean. That makes six known
occurrences; the template is still unchanged.

**Another occurrence, 2026-11-13 (book `workflow-hardening`, story 1's review round 1).** A reviewer agent wrote a
CHANGES_REQUESTED review to the template and moved the On PASS section above `## Verdict` by hand to keep the lint
clean. That makes seven known occurrences.

**Another occurrence, 2026-11-15 (book `graph-operations-first-slice`, story 16's review round 1, `52ca6e8a`).** A
reviewer agent wrote a CHANGES_REQUESTED review to the template, and its first lint read it as passed, from the
template's closing `## On PASS (same commit)` heading. It dropped the heading before committing. That makes eight
known occurrences; the template is still unchanged.

**Another occurrence, 2026-11-17 (book `graph-operations-first-slice`, story 42's review round 1).** A reviewer agent writing a CHANGES_REQUESTED review to the template put the On PASS section above `## Verdict` by hand, as story 27's round 1 had, so the lint read the review right. That makes nine known occurrences; the template is still unchanged.

**Seen again, 2026-11-18** (review of `test-suite-hermeticity` #3, round 1, harness friction 4). That review put its close-out checklist above `## Verdict` by hand, so its CHANGES_REQUESTED reads as final. The template is still unchanged.

**Seen again, 2026-12-01** (review of `tapestry-lmdb-protocol` #1, round 1, harness friction 2). The dispatch told the reviewer agent the rule, and the review put its On PASS section above `## Verdict`, so its CHANGES_REQUESTED reads as final. The template is still unchanged.

**Seen again, 2026-12-01 (graph-operations-first-slice #49, Loom A10.22.a, review round 1).** The reviewer followed the template, so its `## On PASS (same commit)` heading came after `## Verdict` / **CHANGES_REQUESTED**, and `harness-lint` L1 read the review as PASS-final. The session renamed the heading to `## The story's status (same commit)` (commit `c84d9bf94`). The template still has the heading after the verdict.

**Seen again, 2026-12-04** (review of `tapestry-lmdb-protocol` #2, round 1, harness friction 4). Written in the template's order, the review linted as PASS-final, and L1 reported its story. The reviewer moved its On PASS section above `## Verdict`, as story 1's review did. The template is still unchanged.
