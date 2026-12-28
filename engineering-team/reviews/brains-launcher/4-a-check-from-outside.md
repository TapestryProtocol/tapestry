# Review of Story 4, a check from outside

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-27
**Diff:** `git diff c9f887574..4ff734fc6`
**Story:** `engineering-team/stories/brains-launcher/4-a-check-from-outside.md`
**Test plan:** `engineering-team/stories/brains-launcher/4-a-check-from-outside.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**APPROVED**, after the fourth round, on two conditions. There is no must-fix.

1. The script has not been run against a running instance. Its first such run, with `--owner` as well, is still to be done,
   and nobody should rely on a `PASS` before it.
2. The full gate in CI passes on the pull request.

The two should-fix findings can follow in a later change.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node --test "deploy/launcher/test/*.test.js"` at `4ff734fc6`: 238 passed, 0 failed. The new suite has 26 of them.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `test/brains-launcher-repo.test.js`: not run by the reviewer. It is CI's to run.
- [ ] `integration.sh`, `isolation.sh` and `security.sh`: not run. They need Docker or a host.

## Acceptance criteria

All six are held by `deploy/launcher/test/read-access-script.test.js`.

| Criterion | State |
|---|---|
| AC-1 one address is enough | Met. Every door that ADR 0012 Decision 9 names is asked and has a line |
| AC-2 three answers | Met. The criterion now says what the code does |
| AC-3 a verdict to act on | Met. Code 0 is set in one place, together with `read access: PASS` |
| AC-4 what stays open is open | Met |
| AC-5 as the owner | Met. No run printed any part of the session |
| AC-6 it leaves nothing behind | Met. The event has a wrong signature, no redirect is followed and no other host is called |

## What was tried

- The script, as a child process, against stand-in servers on loopback. With the app's own read-access gate behind the
  stand-in, a private and a public one each pass in their own mode, with and without `--owner`.
- A made-up session, sent back by the stand-in in 15 written forms and 25 places, in both modes: 750 runs. All output was
  searched for any eight characters in a row of any form. None was there.
- Every place in the script that prints, traced back to where each part of the line comes from.
- 46 redirect addresses, among them other hosts written in unusual ways. None that leads to another host is described as
  the instance's own.
- Failed connections: broken answers, two kinds of wrong certificate, TLS alerts. Each is named by an error code.
- 14 kinds of relay behaviour, with a limit of one second. None held a check past the limit, and memory stayed bounded.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Should fix | Five rules that the code keeps have no test that can fail: `report` builds its line with `formatReportLine` and gives it the session to hide, the line for an instance that isn't ready holds only fixed words, a sign-in address with a user name in it isn't `closed`, the number of kept relay messages is capped, and `answer too large` comes before a notice. `deploy/launcher/test/read-access.js:873`, `:865`, `:510`, `:397`, `:555` |
| 2 | Should fix | A relay message over 128 KiB ends the check with `answer too large`, and the relay may hold events up to 1 MiB. A healthy public instance with such an event can fail. The line names the cause. A cap a little above 1 MiB would settle it. `:26` |
| 3 | Note | A redirect to a `blob:` address of the same origin is described as "another address on this brain". It is `unknown` and fails either way |
| 4 | Note | A reason from the relay that isn't text can end the run early. It ends with `read access: FAIL` and code 1, and the remaining doors get no line |
| 5 | Note | An answer that the relay splits over two WebSocket frames isn't read, so the check fails |
| 6 | Note | A relay that accepts the event with the wrong signature passes the write check. It should fail |
| 7 | Note | The test of the time limit allows half a second of delay. A slow machine could make it fail |
| 8 | Note | The runbook doesn't say what the exit codes mean, or how to pass the session without leaving it in the shell's history |
| 9 | Note | Certificate checks on the WebSocket path have no test. The code leaves them on |

## The earlier reviews

Three reviews asked for changes, at `cb8048c53`, `7aea360b9` and `47cb61eee`. All their must-fix findings are fixed. The
third review's findings:

| Asked for in the third review | Answer |
|---|---|
| Must fix: the address of a redirect isn't printed | Fixed by a stricter rule. No text from the instance is printed on any line. Fixed words say where a redirect leads |
| Should fix: tests for rules that had none | Fixed for the ones that were named, apart from the certificate checks (finding 9) and the call from `report` (finding 1) |
| Should fix: `no answer in time` only when time ran out, and the right answer is always kept | Fixed, each with a test. Finding 2 is what is left |
| Should fix: the sentence about `WWW-Authenticate` in AC-2 | Fixed |
| Notes | Left as they are. Findings 4, 6 and 8 repeat three of them |

## Breaks tried

42 changes were made, one at a time: 41 to the script and one to the tests' stand-in. The suite caught 35. The other seven
are finding 1.

The new test that sends the session back was tried on its own terms. A script that let a single written form through turned
it red, and so did a stand-in that sent nothing back.

## Not checked

- A running instance. The web server, the edge, the relay, the database and TLS to a real name weren't part of any run.
- CI on the pull request.
- Node versions other than 24.

## In the same commit

- [ ] The story's `**Status:**` moves from `Draft` when this file is committed.
- [ ] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.
