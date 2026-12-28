# Review of Story 33, the session cookie can be kept to HTTPS

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer, apart from what was done about each finding and the last section, which the
author's side filled in.
**Date:** 2026-12-27
**Diff:** `git diff ab08579e9..412385e8c`
**Story:** `engineering-team/stories/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/33-the-session-cookie-can-be-kept-to-https.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0014-the-session-cookie-can-be-kept-to-https.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**PASS.** Nothing has to be fixed in the code. Three findings should be fixed before this lands: sentences in the papers
that the code has moved past, tests that are missing, and one line in a test helper.

In every request tried, the code did what ADR 0014 decides. With the setting off, every answer was the same as before the
change.

## Quality gates

- [ ] `npm test` by the reviewer: not run. On the reviewer's machine its live suites can reach an instance, so there is no
      `gate:status` line to quote (OPEN.md row 294). The full run is CI's, on the pull request.
- [x] At `412385e8c`, each run alone by the reviewer, all passed: `session-cookie` 12, `sign-in-handshake` 14,
      `sign-in-return` 11, `own-origin` 19, `app-build` 9, `read-access-gate` 24, `read-access-policy` 39,
      `read-access-sweep` 16, `read-access-notice` 7, `external-cli` 70, `openapi-coverage` 13, `openapi-document` 11,
      `failure-answers-scan` 31, `gate-result-record` 34, `ci-test-job` 15.
- [x] `operations/listen-host-and-local-trust`: 22 passed and 1 failed. The failure is LH2, which the review of story 30
      records as failing on that machine before its change too.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `npm run test:playwright`: not run.
- [ ] `mcp-server` and `mcp-server-http`: not run. CI has to run them, because the MCP server signs in through the changed
      client.

## Acceptance criteria

| Criterion | Held by |
|---|---|
| AC-1 off changes nothing | `session-cookie`, and the reviewer's comparison with the code before |
| AC-2 on, the cookie is for HTTPS and this host | `session-cookie` |
| AC-3 a sign-in over plain HTTP is told why | `session-cookie`, `sign-in-return`, `sign-in-handshake`. See findings 2 and 4 |
| AC-4 a local caller goes on as before | `session-cookie` |
| AC-5 the caller's address is unchanged | `session-cookie` |
| AC-6 a wrong value stops the start | `session-cookie`, `operations/listen-host-and-local-trust` |
| AC-7 one set of options | `session-cookie` |
| AC-8 the client knows both names | `external-cli` |

## What was tried

- 1,680 requests to the app that `src/app.js` builds, with the setting on and off, on a private and a public brain. They
  varied `X-Forwarded-Proto`, `X-Forwarded-For` and `X-Real-IP`. The cookie and the refusal followed the first value of
  `X-Forwarded-Proto`. Who counts as a local caller was the same with the setting on and off.
- `arrivedOverHttps` and the session library's own check, given 300,000 made-up header values, each with and without a TLS
  socket. They agreed on all of them.
- The four sign-in routes with seven methods and nine kinds of body. Every `POST` that the app could read got the same
  refusal. A challenge begun over HTTPS was still good after a refusal.
- 24 completed sign-ins over HTTPS, by the owner, an admin and a stranger, some with an earlier session. Each answer that
  said success set a cookie.
- 14 forms of a stored session, over the memory store and over the Redis store with a stand-in client. With the setting
  on, only a session whose cookie is `Secure` counted, and any other was ended. The app and the gate agreed on each.
- A cookie with no valid signature. It ended nothing.
- A store that fails to read, fails to end a session, or says it is disconnected. No caller was signed in by a failure.
- A server that ends TLS itself, with the setting on and off. The cookie was the same and the sign-in held.
- The same series of requests on the code before and after, with the setting unset, empty and `off`: 2,989 lines of answers
  and log. None differed.
- The command-line client's sign-in, end to end. Over HTTPS it held. Without the header the client printed the server's
  sentence. When the app no longer knew a kept sign-in, the client signed in again by itself.
- The two sign-in pages of the server and the web app's, by reading. Each puts the sentence on the page as text.
- All 15 tests the plan names exist.

## Findings

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Should fix | Some sentences of the papers are older than the code. ADR 0014's implementation notes name two handlers and two routes, where all four routes ask, and leave out `src/middleware/secureSessionStore.js`, the sign-in pages and their tests. Its Decision 9 leaves out the session tests. It says that it amends no record, while `bootLines()` in ADR `graph-operations-first-slice/0070` now has a third line and `problems()` a second setting. The test plan says that every test but the first fails on the code before: four pass there. Its edge cases name the first steps only, and its list of commands leaves out `sign-in-return` | The papers are brought in line with the code: four routes, the store around the store, the pages and their tests, the session tests, and the amended line for ADR 0070 |
| 2 | Should fix | Tests should hold five things the code does. The refusal also goes to a caller who is already signed in. A server that ends TLS itself accepts a sign-in with the setting on and no proxy header. A stored session counts only when `secure` is `true` itself, and one with no cookie data doesn't count. A session store that can't be read is reported as a failure with the setting on too. The log line about a session that could not be ended doesn't hold its id. `test/session-cookie.test.js` | Tests added in `705dd3b47`, one for each of the five, and two more from the reviewer's breaks |
| 3 | Should fix | `test/helpers/builtApp.js` clears the settings of the caller's environment before it starts the app. `TAPESTRY_SECURE_COOKIE` belongs in that list: with it set to `on` in the shell, `sign-in-handshake`, `own-origin` and `read-access-gate` fail | Fixed in `beddb09c5`. With the variable `on` in the shell the three suites pass |
| 4 | Note | The older graph page that is committed as a build, `public/kg/`, has a sign-in of its own. It shows its usual words for this refusal. Decision 5 and AC-3 could name the three pages they mean | Decision 5 names the three pages and says that the older page keeps its usual words. That page is left as it is |
| 5 | Note | "Before it looks at anything else" holds for the handler. A body that can't be parsed is answered before any handler runs, the same for everyone. Decision 5 could say so | Decision 5 says so |
| 6 | Note | The guide could say what turning the setting off again means. Browsers keep a `Secure` cookie from being replaced over plain HTTP, so a person who then signs in over plain HTTP at the same host name may first have to clear the old cookie. This is from the browsers' rules and was not tried. `docs/CONFIGURATION.md` | The guide's row says so, in `f815d3194`. Not tried in a browser |
| 7 | Note | When both cookie names arrive, the client takes the host-only one even if its value is empty. That is worth deciding before the rename of Decision 8. `clients/cli/src/instance.js` | Left for the rename, which this story doesn't build |
| 8 | Note | The head comments of `sessionOptionsFor` in `src/app.js` and of `test/sign-in-handshake.test.js` each have a line that was not wrapped. A comment in `bin/control-panel.js` names two settings where the check now covers three | Comments corrected in `f49065ee5` |
| 9 | Note | `deploy/RUNBOOK.md` says that the cookie is `Secure` only under `USE_HTTPS` and that nothing reads `X-Forwarded-Proto`. Both lines need the new setting | Left to the launcher's stories, which change `deploy/RUNBOOK.md` and turn the setting on |

## Breaks tried

45 changes to the code, one at a time. 31 were caught. Four of those were caught only by a test that reads the source.
The 14 that no test caught:

- Six are finding 2: a signed-in caller spared the refusal, the TLS socket not asked, `secure` taken as any value that
  isn't empty, a session with no cookie data accepted, a failed read taken as no session, and the id in the log line.
- Two are in the store: `touch`, and the store's connect and disconnect events, not passed on.
- Two are in how the setting is read: a value that begins with `on`, which the start refuses anyway, and only the first of
  two wrong settings named.
- Two are in the server's own pages: the answer's `error` shown for any code. The web app's page has a test for this.
- One is spaces around the header's value, which Node already removes at the ends.
- One is a log line at the refusal that holds the request's body.

## Not checked

- A browser, a container, a real Redis, and a real proxy in front of the app.
- The MCP server's sign-in through the changed client.
- The full gate, by the reviewer.

## After the review

The reviewer read `ab08579e9..412385e8c`. The commits after it change tests, one test helper, one row of the guide and
three comments, and no other code. The reviewer did not read them. The author's side read them and ran `session-cookie`
(18), `sign-in-handshake` (15), `sign-in-return` (11), `own-origin` (19), `app-build` (9), `read-access-gate` (24),
`read-access-policy` (39), `read-access-sweep` (16), `read-access-notice` (7), `external-cli` (70), `openapi-coverage`
(13), `openapi-document` (11), `failure-answers-scan` (31) and the lint on them. All passed.

## Checked in a container, by the author's side

The branch, with `staging` and story 31 merged in, was built into the container image and started from the launcher's
template on a developer's machine, one instance at a time. Requests went through the container's own web server, with
the forwarding header a host's outer web server sets.

With the setting unset the instance behaved as story 31's does, and its session cookie had no `Secure`. With
`TAPESTRY_SECURE_COOKIE=on` the start line said that the session cookie is kept to HTTPS. Each of the four sign-in
routes, asked without HTTPS, answered `400` with the code `https-required` and set no cookie. Asked over HTTPS, the
cookie was `Secure`, `HttpOnly` and `SameSite=Lax` with no `Domain`. The owner signed in and stayed signed in, and a
caller inside the container still read without a session.

The reviewer did not see these runs. A real browser, a real Redis and a host's outer web server were not part of them.

## In the same commit

- [x] The story's `**Status:**` is `Done`, its link to this review is filled in, and the epic has its line.
- [x] ADR `graph-operations-first-slice/0070` has its "Amended by" line.
- [x] A run in a container: done after the review. The section above has it.
- [x] Firmware reinstall: not needed. No concept definition changed.
