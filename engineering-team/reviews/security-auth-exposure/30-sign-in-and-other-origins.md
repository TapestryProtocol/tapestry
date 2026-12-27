# Review of Story 30, sign-in and other origins

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the author's side, from the reviewer's reports, with what was done about each finding.
**Date:** 2026-12-26
**Diff:** first round `git diff c18a03258..56dce013d`, second round `git diff 56dce013d..21ec4c289`, third pass
`466b105dc`, `43f994ab7` and `35c9701d4`. The first two rounds' hashes are the ones each round read, from before the
branch was moved onto `staging`; the third pass's are in the branch's history.
**Story:** `engineering-team/stories/security-auth-exposure/30-sign-in-and-other-origins.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/30-sign-in-and-other-origins.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0011-sign-in-and-other-origins.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**PASS**, after two rounds and a third pass over the last code commits and the paper. Nothing has to be fixed before a
merge.

The first round found nothing that had to be fixed and four things that should be. One was in the code, one in the text of
the record and the story, and two in the tests. All four were answered in one more commit and a correction of the text.
The second round found them closed, and left three small notes.

## Quality gates

- [ ] `npm test` by the reviewer: not run. On the reviewer's machine its live suites can reach an instance, so there is no
      `gate:status` line to quote (OPEN.md row 294). The full run is CI's, on the pull request.
- [x] The full `npm test`, run by CI on `43f994ab7`: all seven checks green. `sign-in-handshake` 13 passed, `own-origin` 19,
      `app-build` 9, `external-cli` 69, `login-signature-verification` 13, `failure-answers-scan` 31,
      `tagging-edges-pass-routes` 40, `operations/empty-conf-value` 9, `openapi-document` 11, `openapi-coverage` 13, and
      the four shares of `mcp-server-http`. The author's side read these figures from CI's log. The reviewer did not.
      The commit after that run, `35c9701d4`, changes two lines of the API description. CI runs again on the branch's
      tip, and the merge waits for it.
- [x] Suites run one at a time by the reviewer in the first round, all passed: `sign-in-handshake` 11, `own-origin` 15,
      `app-build` 9, `close-unauth-write-surface` 14, `login-signature-verification` 13, `failure-answers-scan` 31,
      `failure-answers-handlers` 35, `failure-answers-walk` 21, `tagging-edges-pass-routes` 40,
      `operations/empty-conf-value` 9, `external-cli` 69, `openapi-document` 11, `openapi-coverage` 13.
- [x] `operations/listen-host-and-local-trust`: 22 passed and 1 failed. The failure is LH2, which fails on that machine
      before the change too.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `npm run test:playwright`: not run. The two sign-in pages were read, and a test runs their script.

## Acceptance criteria

| Criterion | Held by |
|---|---|
| AC-1 every key gets the same answer | `sign-in-handshake`, by request to the built app |
| AC-2 only a checked signature decides | `sign-in-handshake`. The general sign-in's part since finding 3 |
| AC-3 failures are fixed sentences | `sign-in-handshake`, which also reads the app's log |
| AC-4 another origin has no session | `own-origin`. The check route's part since finding 1. The text since finding 2 |
| AC-5 the owner's own use goes on | `own-origin`. The configured domain name beside `Host` since finding 4 |
| AC-6 credentials stay on the brain's own origin | `own-origin` |
| AC-7 another origin is never local | `own-origin`, and PX34 in `tagging-edges-pass-routes` |

## What was tried

- Over 200 requests to the app that `src/app.js` builds, with many values of `Sec-Fetch-Site`, `Origin`, `Host`, the
  path and the body. The handshake's answers, the cookie and sign-out were also sent to the code before; the rest was
  compared by reading. The rule answered as ADR 0011 says. No answer told the owner's key from another before the
  signature.
- The callers in this repo that must keep working. The command-line client was run through its suite. The MCP server's
  client, the app's calls to itself and the firmware install were read, not run. None is found to be locked out.
- The three edited suites, each changed line beside the old one. Nothing is lost.
- The pages' sentences. Each is true at the moment it is shown.

## Findings, first round

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Should fix | A sign-in check asked from another origin started a session | It starts none now, and `own-origin` holds it |
| 2 | Should fix | ADR 0011 Decision 2 and AC-4 claimed the rule for every browser and every address | Both now say where the rule holds and which layer applies elsewhere |
| 3 | Should fix | No test held the general sign-in's answer to a failed signature | `sign-in-handshake` holds one answer, whoever the key belongs to |
| 4 | Should fix | No test held that `Host` still counts when a domain name is configured | `own-origin` holds it |
| 5 | Note | No test held four smaller points: `X-Forwarded-Host` is not read, what counts as an API path, the first step asks the settings reader for nothing, and a refused key is not on the session | Each has a test |
| 6 | Note | A sentence in the record was wider than the rule on two services that share a host name | Corrected |
| 7 | Note | The API description gave no body for one 400 | Added |
| 8 | Note | A comment in `tagging-edges-pass-routes` described the earlier answer, and so did ADR `tagging-edges/0006` | The comment is corrected, and the record has a dated line |
| 9 | Note | OPEN.md row 326 asks for this rule | The row has a dated note and stays open for the part this story leaves |
| 10 | Note | The test plan's names were not the suites' names | The plan was rewritten from the suites |

## Breaks tried, first round

39, one at a time. 30 were caught. Of the other nine, seven are caught now: six behind findings 3 to 5,
and a slower first step for the owner's key, when it comes from reading a setting. The two left are a key form that takes
lower case only, which refuses no key that could sign in, and a false sentence in the API description.

## Second round

The second round read the one commit that answers the first, `21ec4c289`, and the corrected record and story. It found
nothing that has to be fixed and nothing that should be. Findings 1 to 4 are closed. No assertion was removed or loosened.

- **Finding 1.** The reviewer's own requests from the first round now get an answer that sets no cookie. About 800 more,
  from several kinds of other origin and with the owner's session, another cookie or none, went to the sign-in steps and
  to other routes. None set a cookie or ended the owner's session. A sign-in begun before them still completed after them.
- **Signing in.** It completes at both sign-ins for the headers a current browser sends, for `Origin` alone, for a caller
  with neither header, and from loopback.
- **The text.** Every sentence of ADR 0011's Decision and of AC-1 to AC-7 is true of the code. Each is held by a test,
  apart from what they say about browsers themselves.
- **The new tests.** Each has a control beside it and fails for its own reason.

**Breaks.** 24 at the new tip, 21 caught. Among them are the seven named above. The three left are two forms of a first
step that reads a settings file by itself, past the shared reader, and one session setting that changes nothing here.

**Suites**, each run alone, all passed: `sign-in-handshake` 13, `own-origin` 19, `login-signature-verification` 13,
`close-unauth-write-surface` 14, `failure-answers-scan` 31, `failure-answers-handlers` 35, `tagging-edges-pass-routes` 40,
`operations/empty-conf-value` 9, `external-cli` 69, `openapi-document` 11, `openapi-coverage` 13. The harness lint is
clean.

**Notes.** Three, all small. The API description's 400 for the owner's sign-in used `oneOf` for two bodies that a strict
validator can't tell apart. One test's name claimed a little more than the test holds. One comment line was too long.
The last two code commits, `466b105dc` and `35c9701d4`, were read in a third pass. The first closes the three notes, but
made one assertion looser: a field that the API description doesn't name, in a 400 of the owner's sign-in, was no longer
caught. The second closes that. Of 14 breaks tried at the first, 11 were caught. Two of the other three were that gap, and
both are caught at the second. The last adds an unused body to the description and changes no answer. Four suites, each
run alone at `35c9701d4`, all passed: `sign-in-handshake` 13, `own-origin` 19, `openapi-document` 11, `openapi-coverage`
13. The harness lint is clean.

## Not checked

- A browser. What a browser stores and sends is taken from the web standards, and no test holds it.
- A running instance from outside, which ADR 0011 Decision 5 asks for.
- A container behind the web server.
- `mcp-server-http` and `setup-status`, which can't run on the reviewer's machine and are CI's to run.
- The full gate, by the reviewer.
- The time an answer takes.

## Checked after the review, by the author's side

The branch, with `staging` merged in, was built into the container image and started from the launcher's template on a
developer's machine. Requests went through the container's own web server. The first step of both sign-ins answered the
owner's key and another key alike. A sign-in shaped as a browser's, from the instance's own origin, completed. A request
with that good session from another origin was judged as signed out, and a write only the owner may make got 401 from
there, which is the outside check ADR 0011 Decision 5 asks for. A caller that sends neither header kept its session.
The reviewer did not see this run. A real browser and a host's outer web server were not part of it.

## In the same commit

- [x] The story's `**Status:**` is `Done`, and its line in the epic says so.
- [x] OPEN.md row 326 has its note, and ADR `tagging-edges/0006` its dated line.
- [x] The book stays Open. Its bullet on the records also waits for the operational routes.
- [x] Firmware reinstall: not needed. No concept definition changed.
