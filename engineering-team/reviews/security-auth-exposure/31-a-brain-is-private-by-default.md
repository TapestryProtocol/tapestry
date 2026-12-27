# Review of Story 31, a brain is private by default

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer, apart from what was done about the third round's findings and the last section, which
the author's side filled in.
**Date:** 2026-12-26 and 2026-12-27
**Diff:** first round `git diff 17852499b..da7050eb3`; second round `git diff da7050eb3..ad9c48ca1`;
third round `git diff ad9c48ca1..067b6d61f`. One commit came after the third round, `55490a8b6`.
**Story:** `engineering-team/stories/security-auth-exposure/31-a-brain-is-private-by-default.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/31-a-brain-is-private-by-default.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**PASS**, after the third round. The first round asked for changes: one finding had to be fixed and six should have been.
All seven are answered. The second round passed with two missing tests and five notes, and those are answered too. The third
round found nothing that has to be fixed and nothing that should be. It has three notes.

In every round the gate did what ADR 0012 says in every request tried.

## Quality gates

- [ ] `npm test` by the reviewer: not run. On the reviewer's machine its live suites can reach an instance, so there is no
      `gate:status` line to quote (OPEN.md row 294). The full run is CI's, on the pull request.
- [x] At `067b6d61f`, each run alone by the reviewer, all passed: `read-access-policy` 39, `read-access-gate` 24,
      `read-access-sweep` 16, `sign-in-return` 10, `read-access-notice` 7, `openapi-coverage` 13, `openapi-document` 11,
      `failure-answers-scan` 31, `gate-result-record` 34, `ci-test-job` 15.
- [x] `site-trust-signals` at `067b6d61f`: 21 passed and 8 were skipped. The 8 need a running instance.
- [x] Run last in the second round, at `ad9c48ca1`, all passed: `own-origin` 19, `sign-in-handshake` 13, `app-build` 9,
      `external-cli` 69, `appearance-setting` 16, `appearance-setting-light` 11, `appearance-setting-working` 14,
      `appearance-setting-home` 19.
- [x] Run in the first round only, at `da7050eb3`, all passed: `close-unauth-write-surface` 14, `publish-switch-owner` 32,
      `firmware-safety-switch` 26, `admin-action-sweep` 9, `admin-action-sweep-access` 13, `admin-action-sweep-named` 6,
      `setup-open-sign-up` 41, `community-class-thread-pull` 10, `assistant-duties-settings` 36,
      `operations/firmware-install-refuses-without-local-trust` 15, `operations/empty-conf-value` 9.
- [x] `operations/listen-host-and-local-trust`, first round only: 22 passed and 1 failed. The failure is LH2,
      which the review of story 30 records as failing on that machine before its change too.
- [ ] `mcp-server`, first round only: 24 passed and 39 could not run, because the client's packages are not installed
      on the reviewer's machine. CI has to run it.
- [x] `bash scripts/harness-lint.sh`: clean at `067b6d61f`, 0 violations.
- [ ] `npm run test:playwright`: not run.

## Acceptance criteria

| Criterion | Held by |
|---|---|
| AC-1 private unless set | `read-access-policy` |
| AC-2 the owner sets it | `read-access-policy`, by request to the built app |
| AC-3 the owner's side passes | `read-access-gate`, `read-access-policy` |
| AC-4 a short list stays open | `read-access-sweep`, `read-access-gate` |
| AC-5 one closed answer | `read-access-gate`, `read-access-sweep` |
| AC-6 the check route | `read-access-gate` |
| AC-7 the sign-in page | `sign-in-return` |
| AC-8 and AC-9 the notice | `read-access-notice` |
| AC-10 the app closes no install by surprise | `read-access-policy` |
| AC-11 the question is asked once | `read-access-policy`. Not met in the first round, see finding 1 |
| AC-12 when it can't tell, it waits | `read-access-policy` |
| AC-13 the brain's own work goes on | `read-access-gate`. The MCP server's part is CI's to run |
| AC-14 a public brain reads as before | `read-access-gate`, `read-access-sweep` |
| AC-15 the sweep | `read-access-sweep` |

## What was tried, first round

- About 250 different requests to the app that `src/app.js` builds: as a stranger, a signed-in stranger, an admin, the
  owner and a local caller. They varied the method, the path, the headers and the body. Each got the answer ADR 0012 gives,
  or was refused by Node before it reached the app.
- A closed path and a missing one, compared whole. They were the same.
- The owner's route, from another origin and with other bodies. Only the owner's own request changed the mode.
- About 40 first and later starts, with different files, settings and records in the data folder.
- The callers in this repo that ask the app over HTTP, by reading.
- The cost of a refused request: about half a millisecond, with no log line and no session read when it has no cookie.

## Findings, first round

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Must fix | A brain that has been made private has to stay private when that setting is lost, whatever its first start recorded. `src/lib/readAccess.js`, `src/api/read-access/index.js` | Fixed in `9d470d341`, `82b7dd2c1` and `d03e897ca`. The owner's `private` is kept in the first-start record too, and either file keeps the brain closed. A start with a value that says private closes the record |
| 2 | Should fix | A general settings save should refuse a settings file it can't read, as `PUT /api/read-access` does. `src/config/settings.js` | The general save stays as it was, by decision. The brain stays closed, because the record holds the owner's choice |
| 3 | Should fix | A first start that can't write its record should not leave a new brain to be judged as an old one later. `src/lib/readAccess.js` | Fixed in `8b24e2f2c` for as long as the app runs: it keeps the decision and writes it as soon as it can. A restart before that decides again, and Decision 7 says so |
| 4 | Should fix | `.env.example`, `docker-compose.yml` and the table in `docs/CONFIGURATION.md` say that unset means private. They should add that an install which already held data stays public until its owner chooses | Fixed in `2105e88cd` |
| 5 | Should fix | `docs/CONFIGURATION.md` should say that the container writes `brainstorm.conf` anew at each start, and that the web server in this repo does not ask the check route yet | Fixed in `2105e88cd` |
| 6 | Should fix | The sweep should fail for a route that is added under the web app's own asset path. `test/helpers/readAccessSweepChild.js` | Fixed in `fbdbe0333`. Each open entry names the doors it is for, and any other door under it fails by name |
| 7 | Should fix | Developer scripts and two examples in the docs ask the app from the host, which is not a local caller. They need a public setting or a sign-in on a new local stack. `scripts/dev-refresh.sh:126`, `scripts/tl-ladder-validate.js`, `scripts/tl-prune-fixtures.js`, `deploy/launcher/test/integration.sh:170` | Answered in the docs, in `2105e88cd`: a developer's stack sets the brain public. The scripts stay as they were, by decision |
| 8 | Note | No test holds that `docker-compose.yml` passes the variable on, that a request to open a WebSocket meets the gate, or that the record is written whole | Tests added in `04fad2090` and `39321a0dc`. Writing the record in place now fails `read-access-policy` |
| 9 | Note | Where the conf names the setting twice, the app takes the first line and bash the last | Fixed in `3b68b90b8`: the last line counts |
| 10 | Note | The test plan speaks of a graph count that no test supplies, and its table leaves out tests the suites have | The plan no longer speaks of a graph count, and says that the suites hold more tests than its table |
| 11 | Note | Decision 4 says in the present tense that the web server and the edge ask. That work is in other stories | Decision 4 now says which parts come with other stories |

**On finding 1.** The record gives "losing the setting closes the brain" as the reason for its default. That holds for a
brain that was private at its first start. It should hold as well for one that its owner closed later. One way is to
write the record as private when the owner saves `private`, and at a start where the mode in force is private. Decision 7
then needs a sentence for it, and one assertion in `read-access-policy` changes. AC-11 needs a test that begins with an
install that already held data.

## Breaks tried, first round

59, one at a time: 52 changes to the code, and 7 doors added to the app.

- Of the 52, 46 were caught by the five new suites and one more by `operations/listen-host-and-local-trust`. Two of the
  other five change nothing a caller can see. The last three are finding 8.
- Of the 7 doors, the sweep failed for three. A fourth was counted and was closed, as it should be. One is finding 6. Two
  stood outside what the sweep reads: inside the origin rule, and in the start script beside the app.

## Second round

The second round read the twelve commits that answer the first, and the corrected record, story and test plan. The
reviewer's own requests and starts from the first round were sent again.

**What was tried**

- The first round's cases for findings 1, 2 and 3. The brain stayed closed in each, also after a restart and with a value
  in the environment that says otherwise. The one case left open is the restart that Decision 7 names.
- 72 saves of the owner's choice in which one file could not be read or written: two choices, six states of the files,
  three failures, with the environment set and not set. Every save that was reported as saved held.
- A decision that waits to be written, with the owner's choice made before and after it is written. The choice held.
- The owner's route again, as a stranger, a signed-in stranger, an admin, and from other origins. None could change the
  mode. A stranger's requests to a private brain wrote nothing to the log.
- 6,000 made-up values in the conf file, and 29 forms written by hand, each compared with bash. For a value on the line
  that sets the name, the app never opened a brain that bash would leave closed. Finding 18 has the rest.
- Page addresses of different lengths. The longest `Location` header was about 6,000 characters.
- Every test the plan names exists. No assertion was loosened. Two expectations changed, and both follow the new decisions.

**Findings, second round**

| # | Severity | Finding | What was done |
|---|---|---|---|
| 12 | Should fix | A test should hold that the owner's `private` ends a decision that waits to be written. The code does this. `src/lib/readAccess.js`, `closeRecord` | Test added in `146469ff2` |
| 13 | Should fix | A test should hold that a `private` that wasn't saved answers 500 on a brain that is already private. The code does this. `src/api/read-access/index.js` | Test added in `146469ff2` |
| 14 | Note | A save of `public` that fails should leave the brain as it was, also when the settings file is what can't be written | Fixed in `e57e4c9bc`: the owner's `private` goes back into the record |
| 15 | Note | A first-start record that can't be read should close the brain when the owner has no saved choice, as an unreadable settings or conf file does | Fixed in `e7ade2fd0`, below the owner's saved choice and above the environment |
| 16 | Note | The sweep knows a door by its name. It should also fail when two doors have the same name under an open entry | Fixed in `067b6d61f`: every name that two doors share fails the sweep |
| 17 | Note | Three sentences of ADR 0012 are wider than the code. A direct-local caller can save a choice too. A save of `public` needs the record only when the record says closed. The implementation notes still say that every save is refused while the settings file can't be read | The record is reworded, and the comments, the guide and the API description with it, in `aa0ab8ad5` |
| 18 | Note | "The conf file is read as bash reads it" holds for a plain line that sets the name. The app doesn't run the file, so the sentence should say that | Reworded in the record and in `aa0ab8ad5` |

**Breaks.** 26 changes to the code and 12 doors added to the app, one at a time.

- Of the 26, 20 were caught. One of the other six changes nothing a caller can see. Two are findings 12 and 13. The last
  three are small: the log line of a failed save, the words the owner gets in its answer, and a misspelled value at a start,
  which closes the record as the exact word does.
- Of the 12 doors, 9 were caught, two of them by the gate's suite and not by the sweep. One stood behind the app's own door
  of the same name and never answered. The other two are a middleware that every request passes, which the suite's head
  comment names, and finding 16.

## Third round

The third round read the seven commits that answer the second, and the corrected record, story and test plan.

**What was tried**

- 2,520 saves of the owner's choice: seven states of the record, four of the settings file, five ways the settings can fail
  to be written, a failure at either write of the record, three environments and both choices. When the settings can't be
  written and the record can, a brain that its owner closed stays closed. A `public` that was saved is in force at once.
- 720 starts with a record that is there and names no mode: fifteen shapes of it, with and without a saved choice, an
  environment value and a conf value. The brain was private in each, unless its owner had saved `public`. The start logged
  one line, the record was left as it was, and no brain that was private had the mark.
- Page addresses on both sides of the limit. The longest `Location` header was 2,014 characters.
- The four gaps in the tests that the second round's breaks showed. Each break is caught now.
- All 57 rows of the test plan name a test that exists. Record 0012 and the guide say what the code does.

**Breaks.** 12 changes to the code and 4 doors added to the app, one at a time. All 4 doors and 10 of the 12 were caught.
The other two are finding 19 and an error in the put-back itself, which would change the answer's words and not the mode.

**Findings, third round**

| # | Severity | Finding | What was done |
|---|---|---|---|
| 19 | Note | The test for a damaged record should also hold that the answer has no mark, with the launcher's mark set. The code does this. `test/read-access-policy.test.js` | Assertion added in `55490a8b6`, with the mark set and not set |
| 20 | Note | The start's log line should say that the first-start record can't be read. Now the owner of a brain closed that way sees only `private (first-start)` | Fixed in `55490a8b6`: the line says that the record can't be read, and that the brain is private until its owner saves a choice |
| 21 | Note | "A save that fails changes nothing" holds when one write fails. When the record can't be put back either, the answer's `mode` says what is in force, and Decision 2 could say so. AC-2 could say that a direct-local caller can save a choice | Decision 2 and AC-2 say so now |

**After the third round.** The reviewer did not read `55490a8b6`. It adds one sentence to the start's log line and two
assertions to one test, and changes nothing else. The author's side read it and ran `read-access-policy` (39),
`read-access-gate` (24), `read-access-sweep` (16), `read-access-notice` (7), `sign-in-return` (10) and the lint on it. All
passed.

## Not checked

- A browser, a container, and the web server in front of the app.
- The MCP server's signed-in read, by a run. The change was read.
- `llms-txt`, `information-for-agents` and the live part of `site-trust-signals`, which ask a running instance.
- The full gate, by the reviewer.

## Checked after the review, by the author's side

The branch, with `staging` merged in, was built into the container image and started from the launcher's template on a
developer's machine, one instance at a time. Requests went through the container's own web server.

A fresh instance started private, and its start line said so. A visitor's API request got `401` with the code
`sign-in-required`, and a page request was sent to `/sign-in` with the address to return to. The sign-in page and what it
loads were served. An account that is neither the owner's nor an admin's signed in and got the same answer as a visitor.
The owner signed in and read. The owner saved `public` and a visitor could read; the owner saved `private` and the
visitor was refused again. A visitor's own save was refused. A caller inside the container read and wrote without a
session. After a restart the instance was still private, by the owner's choice.

A second instance ran on `staging`'s image until it held data, and the image was then replaced on the same volumes. It
stayed public, its start line said so, and the owner's read of the setting said that the upgrade had left it public. The
owner saved `private`. A visitor was refused from the next request on, and still after a restart.

The reviewer did not see these runs. A real browser and a host's outer web server were not part of them. Neither were
the relay path and the database pages, which that web server answers for.

CI's first run on the pull request failed one test: the gate's test of a failing session store read the app's log
before the pipe had delivered the line. Two commits mend it, `f3d360a14` and `dd0234747`, and with it three more tests
that depended on a fast runner. They change test files only. A second reviewer who wrote none of them read both the
diagnosis and the first commit and passed them. The second commit answers that reviewer's points and was not read
again. The reviewer also named two older weaknesses of the same kind, in a test merged with story 30 and in
`mcp-server`, and they are left for a change of their own.

## In the same commit

- [x] The story's `**Status:**` is `Done`, and its line in the epic says so.
- [x] The book's acceptance frame is marked as confirmed by the owner. The book stays Open.
- [x] A run in a container: done after the review. The section above has it.
- [x] Firmware reinstall: not needed. No concept definition changed.
