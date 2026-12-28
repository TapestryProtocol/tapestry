# Review of Story 5, the web server asks before the doors it serves itself

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-27
**Diff:** `git diff 6690a166e..5e63316c2`
**Story:** `engineering-team/stories/brains-launcher/5-the-web-server-asks-before-its-own-doors.md`
**Test plan:** `engineering-team/stories/brains-launcher/5-the-web-server-asks-before-its-own-doors.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**APPROVED**, after the third round, on three conditions. There is no must-fix.

1. Not run in the built image. The image installs nginx 1.18 from Ubuntu 22.04, and this review ran nginx 1.31.11. `nginx -V`
   has to name `http_auth_request_module` and `nginx -t` has to pass in the built image before any instance is updated.
2. Not run against a running instance. After the first update, the check from outside (story 4) has to be run, and the owner
   has to open the database page and connect.
3. The full gate in CI passes on the pull request, and its log shows whether the eight real-nginx tests ran or were skipped.

The one should-fix finding is about a test. It can follow in a later change.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node test/read-access-doors.test.js` with nginx 1.31.11: 15 passed, 0 failed, 0 skipped, three times in a row. No
      process was left running.
- [x] The same suite with the newest line of `docker/nginx.conf` taken out: 3 failed.
- [x] `node --test test/read-access-switch.test.js`: passed. One expectation changed with the configuration page, and it is as
      strict as before.
- [x] `node --test "deploy/launcher/test/*.test.js"`: 239 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations. It ran on an exported copy with no git history.
- [ ] `test/brains-launcher-repo.test.js`: not run by the reviewer. It is CI's to run.
- [ ] `integration.sh`: not run. It needs Docker.

## Acceptance criteria

| Criterion | State |
|---|---|
| AC-1 it asks first | Met on nginx 1.31.11, on all four paths, over HTTP and WebSocket |
| AC-2 it fails closed | Met for every answer that was tried, among them answers that name another path |
| AC-3 the app judges the real caller | Met. The app's own gate was behind the real nginx |
| AC-4 a public brain keeps its doors | Met |
| AC-5 one file for every brain | Met for the file. The test that guards it has a gap (finding 1) |
| AC-6 the brain's own jobs still work | Met with a stand-in app. The runbook line is true |

## What was tried

The reviewer wrote test programs apart from the author's tests. They ran `docker/nginx.conf` on a real nginx, with only the ports
and the path of the mime types changed, and some runs had shorter time limits. The stand-ins behind the doors counted every
connection.

In this round, about 9,000 requests:

- 52 statuses from 200 to 599, each with an `X-Accel-Redirect` header that named one of 11 paths, on each door over HTTP and
  WebSocket. A yes opened the door that was asked and no other. Every other answer gave 401, and nothing behind a door was
  contacted. The same run without the new line failed, so the programs can see the fault.
- 79 other ways for the app to answer, among them the other `X-Accel` headers, wrong lengths, large headers and bodies,
  early answers, split answers and broken ones. None turned a refusal into a yes. Some broken answers with a yes in them kept
  the door shut.
- The app's own gate and check route in private and public mode, with the route present and with it missing. A stranger on a
  private instance was refused each time. With the route missing, the doors stay shut for everyone.

In the round before, on a configuration that differs by that one line: 71 forms of path, 14 methods and `CONNECT`, pipelined
requests, conflicting lengths, 26 sets of headers from a stranger, and the owner's session through every door with 2 MB in one
connection. No request got through a closed door, and the owner got through every one.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Should fix | The text test finds a path past the app by its `proxy_pass` or by a list of refused words. It doesn't see a location that serves files from a folder (`root`, `alias`, or neither), a request that nginx makes by itself (`mirror`, `ssi`, `add_before_body`), or text that follows a quoted `#` on the same line. The file has none of these. A list of the directives that are allowed, with one `proxy_pass` in each location but the one that refuses, covers them all. `test/read-access-doors.test.js:61`, `:506` |
| 2 | Note | Any 2xx answer from the app opens a door, and the check route's only one is 204. The story says "a yes", which is right |
| 3 | Note | A 101 from the app ends a WebSocket request with no 401. Nothing is contacted, and the app never sends one here |
| 4 | Note | A `WWW-Authenticate` header on the app's 401 would reach the caller, and the check from outside would then report the door as unknown. The app never sends one |
| 5 | Note | The one-second limit on the stand-in's `close()` doesn't keep the process alive. If `close()` never settled and nothing else was open, the suite run by hand would end early with code 0. The gate's runner counts that as a failure. `test/read-access-doors.test.js:569` |
| 6 | Note | Without nginx on the CI machine, only the text tests guard the file |
| 7 | Note | A signed-out person who opens a database page gets a plain 401. ADR 0012 Decision 6 sends a page request to the sign-in page. The story gives the 401 in one sentence and doesn't say that it differs from the ADR |
| 8 | Note | The tests start nginx without naming a log for its first moments, so a failed start is also written to the machine's default nginx log |
| 9 | Note | If nginx takes over a second to stop, the tests kill its main process, which leaves a worker behind. The gate's runner ends the whole group |
| 10 | Note | The runbook test looks for three words anywhere in the file, so it would pass on a sentence that says the opposite |
| 11 | Note | The commit messages have no body. The pull request's text should name the conditions above |

## The earlier reviews

Two earlier reviews asked for changes. The first, at `6122700cf`, had one must-fix and four should-fix. The must-fix (the
real-nginx tests can finish, and count from zero) and three should-fix were done by `dffc61d0c`. The fourth, about
`docs/CONFIGURATION.md`, is the last row below. The second review, at `dffc61d0c`, had four should-fix:

| Asked for in the second review | Answer |
|---|---|
| The check follows no redirect that the app's answer names | Fixed, with three tests |
| The text test refuses `if`, `return`, `grpc_pass`, `fastcgi_pass` and a second `proxy_pass` | Fixed for all that were named. Finding 1 goes further |
| The two tests that always run get a time limit | Fixed. Seven ways to make them wait for ever each ended after 20 seconds as a named failure |
| `docs/CONFIGURATION.md` says what the web server now asks before | Fixed |

## Breaks tried

48 changes were made to `docker/nginx.conf`, one at a time. The suite caught 36. Nine of the other twelve are finding 1. The
last three gave away no data: a fixed image, a copy saved to disk, and an include setting with nothing to include.

## Not checked

- The built image, nginx 1.18, Docker, Caddy, a browser and a host. From reading, no difference between the
  two versions opens a door.
- CI on the pull request. The reviewer expects its machine to have nginx with the module, and couldn't confirm it.
- Neo4j Browser with the owner's session.

## In the same commit

- [ ] The story's `**Status:**` moves from `Draft` when this file is committed.
- [ ] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.
