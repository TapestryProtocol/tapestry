# Review of Story 29, the app is built apart from its start

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the author's side, from the reviewer's two reports, with what was done about each finding.
**Date:** 2026-12-26
**Diff:** `git diff 479134040..c18a03258`. The reviewer read the same code as four commits, which were made into one before
the first push. The code at the end of the second round and the code at `c18a03258` are identical.
**Story:** `engineering-team/stories/security-auth-exposure/29-the-app-is-built-apart-from-its-start.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/29-the-app-is-built-apart-from-its-start.test-plan.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md`, amended by this story
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**PASS**, after two rounds. For every request and every start the reviewer tried, the new code gives the same answer as the
old. The first round found two things to fix before a push and three that should be fixed. All five were in the tests and
the commits. None was in the code that moved. The second round found nothing left to fix but the squash, which was then made.

## Quality gates

- [x] The full `npm test`: run by CI on pull request #665, all seven checks green. The author's side read these figures from CI's log. The
      reviewer did not. 822 suites passed. The rest are the live
      suites, which skip in the gate. Read there by name: `app-build` 9 passed,
      `operations/listen-host-and-local-trust` 23 passed, `operations` and the four `mcp-server-http` shares green.
- [ ] `npm test` by the reviewer: not run. On the reviewer's machine its live suites can reach an instance, so there is no
      `gate:status` line to quote (OPEN.md row 294). The review rests on the runs below and on CI's run.
- [x] Suites run one at a time by the reviewer. After the last fix: `app-build` 9 passed in each of three runs, and
      `operations/listen-host-and-local-trust` 22 passed and 1 failed. The failure is LH2, which fails on that machine
      before the change too. It passes in CI.
- [x] Ten edited suites, run before and after the change: the same test names and the same counts.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `npm run test:playwright`: not run. No page changes.

## Acceptance criteria

| Criterion | Met | How it was checked |
|---|---|---|
| AC-1 the app builds without starting | yes | `app-build` |
| AC-2 the entry point starts it only as the program | yes | ten starts of the old and the new program, and `app-build` |
| AC-3 it is the same app | yes | the comparison below, and `app-build` for part of the order |
| AC-4 one function says who a direct-local caller is | yes | the comparison below, LT2 to LT9 |
| AC-5 no check is lost | yes, after the first round's fix | each changed assertion read beside the old one |

## The old code beside the new

- **The program.** The old and the new `bin/control-panel.js` ran as programs, with stand-ins for Redis, the queue, Neo4j
  and the listeners. There were ten kinds of start, among them HTTPS, a bad setting, a failed build and a stop during
  start-up. The exit codes are equal in all ten.
- **The layers.** 538 in each, in the same order. None holds a nested router.
- **The answers.** 67 requests in each start that listened. Status, headers and body are equal, apart from one page that
  prints its folder's path, and so differs between two folders.
- **The direct-local test.** The old and the new middleware answered 131,670 made-up requests side by side: kinds of
  peer, connection shapes, header values and values of the setting. No answer differs. One case was tried apart: when a request's headers
  can't be read, the old code threw and the new code answers "not local". A real request doesn't do that, and the new
  answer is the stricter one.

Start-up differs in three small ways, and none changes the answer to a request. A bad setting stops the program a little
earlier, with the same message and exit code. An error while building is logged as a failed start. The stop handlers are
installed before the build.

## Findings, first round

The first round asked for changes.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Must fix | A check was lost: LB2 no longer held the port's setting and its default | LB2 holds the line again |
| 2 | Must fix | A commit's comments cited a record that isn't in the repo | The commits were made into one before the first push, and no comment cites it |
| 3 | Should fix | No test held that the auth check stands before the API. The code before had the same gap | `app-build` sends an owner-only write with no sign-in and expects the auth check's 401 |
| 4 | Should fix | Two hand-overs from the start to the build were held by nothing: the HTTPS setting, and the queue's start before the API registers | `app-build` holds both |
| 5 | Should fix | No test held that a request that can't be read is not local | LT3 holds it |

## Second round

The fixes touch three files under `test/` and nothing in `src/` or `bin/`. No assertion is removed or changed. The reviewer repeated the breaks
that had passed, and tried new ones. Findings 1, 3, 4 and 5 are closed. Finding 2 was closed after this round, by the
squash.

The new owner-only test was read for a way to pass for a wrong reason. It asks for the exact sentence of the refusal, and a
control beside it shows that the route exists and is reached. It asks only its own server, with its data in a temporary
folder.

The story, the test plan, the book and the note on ADR 0070 were written into the branch after the second round. The
reviewer then read them, and this record, in a third pass against the code at `c18a03258`. It found nothing against the
code and asked for corrections to the wording, which are made in the text as merged.

## Breaks tried

| Round | Breaks | Caught |
|---|---|---|
| First | 24 | 8. Of the other 16, 7 led to findings 1, 3, 4 and 5, and 9 are gaps that the code before had too |
| Second, repeated | 8 | 7. The one left is the cookie's `Secure` flag |
| Second, new | 8 | 7. The one left is the auth check placed above the session. By reading, that would refuse signed-in people on every route that needs a sign-in. The code before had the same gap |

The first round's breaks ran against 16 suites, the second round's against three. The test plan lists the main breaks,
the author's among them, and the gaps under "Not held by a test".

## Left as they are

- Comments in `src/api/index.js`, `src/middleware/routeAccess.js`, `src/operations/openapi.js`, `src/utils/siteTrust.js` and
  `admin-action-sweep` still name `bin/control-panel.js` for what is now in `src/app.js`. Comments in
  `paths-from-settings` and `listen-host-and-local-trust` still say that file can't be loaded without starting the server.
- `afterRegister` has no caller in the product. A test uses it.

## Not checked

- A browser.
- A container: the start with a real queue and its dashboard, a session that outlives a restart on a real Redis, a stop
  from Docker, and a scheduled job.
- The live tests of `llms-txt`, `site-trust-signals`, `information-for-agents` and `stamped-composite-avatar`, which skip
  without a stack.

## In the same commit

- [x] The story's `**Status:**` is `Done`, and its line in the epic says so.
- [x] The book stays Open. This story closes none of its bullets.
- [x] Firmware reinstall: not needed. No concept definition changed.
