# Review of Story 8, the words say that a new brain is private

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-28
**Diff:** `git diff 90c48a9be..2ed7dfdd3`
**Story:** `engineering-team/stories/brains-launcher/8-the-words-say-a-new-brain-is-private.md`
**Test plan:** `engineering-team/stories/brains-launcher/8-the-words-say-a-new-brain-is-private.test-plan.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**CHANGES_REQUESTED**, for finding 1. The page's paragraph, the runbook's opening and the sentences in `docs/CONFIGURATION.md` are true
of the code, and none of them promises more privacy than the code gives.

Three conditions stay after the fix:

1. The story's own condition for merging: the web server's and the edge's checks are live on the host, and story 4's check has passed
   on a private brain there. The reviewer has no record of either.
2. The full gate in CI passes on the pull request.
3. The two test files that were not run whole pass there.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node --test "deploy/launcher/test/*.test.js"`: 258 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations. It ran on an exported copy with no git history.
- [ ] `test/brains-launcher-repo.test.js` and `test/read-access-switch.test.js`: not run whole by the reviewer. The bodies of the four
      new or changed tests were run alone, and they pass.
- [x] `read-access-doors`, `read-access-gate` and `read-access-policy`: 23, 24 and 39 passed, 0 failed, 0 skipped. The first runs the
      repo's web server and edge configuration in a real nginx and Caddy on loopback.
- [ ] `integration.sh`: syntax checked only. It needs Docker.

## Acceptance criteria

| Criterion | State |
|---|---|
| AC-1 the page | Met. The paragraph is the approved one, word for word, and the old warning is gone |
| AC-2 the runbook | Met |
| AC-3 the steps still work | Met. The runbook said this before the change, and a test now holds it |
| AC-4 no page disagrees | Met for the old warning. Two current documents still describe reads without allowing for a private instance (finding 3) |

## What was tried

The app ran on loopback with an owner, an admin and a signed-in stranger, and was asked for its check, a page, an API route, the API
documentation and a generated file.

- Private: the owner, the admin and a caller inside the instance passed. A visitor, the stranger and a request that claimed a local
  address in its header were refused everywhere.
- The stranger and the admin could not open the brain. The owner could, though the environment said private, and could close it again.
  Each change held from the next request.
- The launcher's code gives a new brain `private`, with its owner as the only admin.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Must fix | The runbook's first bullet under "What can go wrong" was edited here. One sentence it keeps says more than a public document should, and what it says of every other install isn't true of a private one. A fix: keep the sentence on the private brain, and drop the one before it. `deploy/RUNBOOK.md:231` |
| 2 | Should fix | No test fails when the new sentence about brains the launcher makes is taken out of `docs/CONFIGURATION.md`. The test holds only the sentence after it. `test/read-access-switch.test.js:656` |
| 3 | Should fix | Current documents outside this diff describe who may read without allowing for a private instance: `docs/STACK.md:85`, `docs/GRAPH_OPERATIONS_CATALOG.md:327` and `:329`, and `BIBLE.md:750`. A later change can mend them |
| 4 | Should fix | The runbook also covers a brain run by hand. Its opening says that a new brain is private, while `docs/CONFIGURATION.md` says to treat any other install as readable. The opening could say "a new brain the launcher makes". `deploy/RUNBOOK.md:6` |
| 5 | Should fix | The new test of the runbook's steps spells out one example address. A pattern for any name would do. `test/brains-launcher-repo.test.js:706` |
| 6 | Note | The search for the old warning misses it when a line break falls inside the words, and passes when `git ls-files` gives nothing. Joining white space and asking for a list that isn't empty would settle both. `test/brains-launcher-repo.test.js:714` |
| 7 | Note | A brain launched with "Publish to outside relays" ticked also sends its events to public relays. The page says so beside the box, and the runbook in its table |
| 8 | Note | The launcher's record can lag the owner's choice by up to a day, so "marked public" in the record is not always what is in force. The runbook says so in its table. `deploy/RUNBOOK.md:25` |
| 9 | Note | The plan says that the tests for new behaviour fail on the code before it. Three of the four bodies run alone do. The one for AC-3 passes there, because those words were already in the runbook |

## Breaks tried

12 changes were made to the words, one at a time, and run against the four test bodies and the `http` suite. The tests caught 7: one
word of the page changed, its middle sentence dropped, the old page warning put back, the old runbook opening put back, that opening
reworded, that opening made to promise more, and the CONFIGURATION sentence on other installs removed.

The five that passed are finding 2, the wrapped old warning of finding 6, the private brain's sentence taken out of the edited bullet,
and a contradicting sentence added in new words, once to the page and once to the runbook.

## Not checked

- A host, Docker, compose, and a brain with its whole app.
- The launcher's page in a browser.
- CI on the pull request.

## In the same commit

- [ ] The story's `**Status:**` stays `Draft` until the change is made and reviewed.
- [ ] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.

## After the review

Written by the author's side, not by a reviewer.

- Findings 1, 2, 4 and 5 are made at `0e02acf9d`, in one commit of text and two test lines. Finding 1 is made as the reviewer
  wrote it: the sentence before the private brain's is gone. These changes were not read by a separate reviewer. Run on them:
  all launcher suites (258 passed, 0 failed), `scripts/harness-lint.sh` (clean), and each changed assertion alone against the
  files.
- Finding 3 goes to a later change of its own. Finding 6 stays a note.
- Condition 1 is met. The web server's and the edge's checks run on the host since 28 December, and story 4's check passed
  there that day, as a caller with no session, against each running private brain.
- The story's `**Status:**` and `Review:` line are set in the commit that adds this file.
