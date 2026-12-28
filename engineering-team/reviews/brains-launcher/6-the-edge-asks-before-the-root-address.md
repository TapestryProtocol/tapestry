# Review of Story 6, the edge asks before the database's root address

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-27
**Diff:** `git diff b5a943bec..739aa0d94`. The third round reviewed it up to `d14fc6679`; see "After the third round".
**Story:** `engineering-team/stories/brains-launcher/6-the-edge-asks-before-the-root-address.md`
**Test plan:** `engineering-team/stories/brains-launcher/6-the-edge-asks-before-the-root-address.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**APPROVED**, after the third round, on five conditions. There is no must-fix.

1. Not run on a host with its real edge. All rounds ran Caddy 2.11.3 on loopback, with no TLS and no Docker.
2. The host's Caddy image was not seen. It is `caddy:2-alpine` at the version the host last pulled. On the day of the merge,
   someone validates the new file on the host with the runbook's command, before Caddy or the host is restarted, and looks at
   the memory the edge's container uses. The same command with `adapt` in place of `validate` has to work there too, because
   the script now uses it.
3. The nightly run uses the script that is already on the host, so the edge loads the new file only on the run after. Run the
   script a second time, or reload by hand as the runbook says. Then the check from outside (story 4) has to be run, and the
   owner has to open the database page and connect.
4. Every running instance is on an image that holds the check route, as the story says. An older one would refuse its owner
   at the root address.
5. The full gate in CI passes on the pull request, and its log shows whether the five real-Caddy tests ran or were skipped.

The two should-fix findings are about files that hold no site. The file in this change holds its sites. Both were made
before the push; see "After the third round".

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node test/brains-roll-script.test.js`: 13 passed, 0 failed. Against the script of the second round, 6 fail, and both
      new tests are among them.
- [x] `node test/read-access-doors.test.js` with nginx 1.31.11 and Caddy 2.11.3: 23 passed, 0 failed, 0 skipped. With
      neither installed: 10 passed, 13 skipped, and the output says so.
- [x] `node --test "deploy/launcher/test/*.test.js"`: 239 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations. It ran on an exported copy with no git history.
- [x] The four gates above were run in the third round, except the run with neither nginx nor Caddy, which is from the second.
- [x] `caddy validate` on the whole `deploy/edge/Caddyfile`: valid.
- [ ] `test/brains-launcher-repo.test.js`: not run whole by the reviewer. H1, H2, H6 and E1 to E3 were run apart from the file
      in the second round, and passed.
- [ ] `integration.sh`: not run. It needs Docker. Its syntax is valid. The answers it expects from the app for a caller with no
      session were checked against the app's own gate.

## Acceptance criteria

| Criterion | State |
|---|---|
| AC-1 it asks first | Met on Caddy 2.11.3. Of the statuses 200 to 599, only 204 opens |
| AC-2 it fails closed | Met. With the app down the caller gets 401, with the whole instance down 502. The database is not contacted |
| AC-3 the app judges the real caller | Met, with the app's own gate behind a real nginx and a real Caddy |
| AC-4 the rest is unchanged | Met for a public instance, for the owner's session, and for plain requests. A real browser was not used |
| AC-5 one file for every brain | Met |
| AC-6 an update brings the new file in | Met on a real Caddy, with a stand-in for Docker. A file with no site is refused, except for the kind in finding 1 |

## What was tried

In the first round, 1,039 requests went through the instance block of `deploy/edge/Caddyfile` on a real Caddy. The stand-in for
the database was never contacted without a 204. Neither file in `deploy/edge/` has changed since.

In the second round the reviewer ran `deploy/host/roll-brains.sh` whole, 43 times. The reviewer's programs are apart from the
author's tests. Git was real, in scratch repositories. Caddy was real, on loopback, and got the script's own arguments. Docker
and the system's commands were stand-ins. New connections were opened all the time to see whether the edge ever stopped.

- A fetched file that Caddy refuses, a commit without the file, a failed fetch and a Docker that doesn't answer each stopped the
  run with nothing changed on the host.
- A local change in the way, a diverged branch and a branch that can't be checked out stopped it too. The checkout stayed where
  it was.
- A failed build, a failed roll and a failed reload each ended the run with an error, and the edge kept its old configuration.
- When a push landed between the fetch and the move, the checkout went to the commit that was checked.
- An edge that was down was started by the update, and its file was checked afterwards.

On the reload itself:

- The same file changed nothing, and open WebSockets stayed.
- A refused file, an empty one, and one that validates and can't be loaded left the old configuration serving.
- The new block was served from the reload on. Open WebSockets closed, and a request under way finished. No new connection was
  refused. In 60 reloads with a changed file, 5 of 706 new connections were reset.

The third round looked at the last commit alone. It makes the script read the file out with `caddy adapt` and refuse one with no
listener. The new check ran against a real Caddy with 22 files, and the whole script ran 16 times with stand-ins for git, Docker and
the system's commands.

- A plain file with no site, an empty one, one with comments only and a refused one did not pass the check. In the whole script, a
  file with no site and a refused one stopped the run with nothing changed.
- When the command that feeds the check fails, the check fails too, also when a whole good file had already come through.
- Some files with no site passed the check and stopped the edge from listening. They are finding 1.
- After the checkout has moved, a file that fails the check or the load ends the run with one error line. It says that Caddy reads
  this file when it next starts.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Should fix | The new check looks for `"listen"` anywhere in what `caddy adapt` prints. A file with no site that sets Caddy's admin address has that word too, and so does one with a logger of that name. Such a file passes, and the reload then stops the edge from listening. The last check reports it afterwards. An admin address in the host's extra global options has the same effect. A look for `"listen":[` refused every such file the reviewer tried and passed every file with a site. `deploy/host/roll-brains.sh:19` |
| 2 | Should fix | When the file holds no site, the journal shows Caddy's "Valid configuration" and then the script's error that the file did not pass Caddy's check. The runbook says that the journal has Caddy's reason, and here it has none. The error can name the missing site. `deploy/host/roll-brains.sh:47`, `:76`, `deploy/RUNBOOK.md:220` |
| 3 | Note | A run starts up to five short Caddy processes, one after another, in a container limited to 128 MB. On the reviewer's machine a validation or a reload took about 40 MB, and the serving Caddy 45 MB |
| 4 | Note | The first validation uses the running container's Caddy version and settings. If the same update changes those in the compose file, the check doesn't cover the new ones |
| 5 | Note | A change to the caddy service in the compose file still recreates the container. "Without a restart" is true of a change to the Caddyfile |
| 6 | Note | If the host's extra global options moved Caddy's admin endpoint, each run would fail its last check while the edge serves, and old images would stay |
| 7 | Note | When the checkout is ahead of the fetched commit, git leaves it there. The second validation still looks at the file on disk before the reload |
| 8 | Note | No test runs `caddy validate` on the whole file, so a wrong word outside the instance block passes the suite. The host's first validation refuses such a file |
| 9 | Note | No test checks that a run which can't get the lock stops. It does stop. The line is older than this change |
| 10 | Note | The edge sets no time limit on the question. nginx ends it after 60 seconds, and nothing is contacted meanwhile |
| 11 | Note | The real-Caddy tests listen on every network interface while they run. A `bind 127.0.0.1` line would keep them on loopback |
| 12 | Note | A comment in the script says that a file which fails the check is one Caddy would not start with. Caddy does start with a file that has no site, and serves nothing. `deploy/host/roll-brains.sh:74` |
| 13 | Note | If Docker can't run a command in the edge's container after the roll, the script says that the file did not pass, though nobody has looked at it. Docker's own error stands above that line |
| 14 | Note | The runbook's steps by hand validate and reload. They don't look for a site |
| 15 | Note | The test's stand-in for Caddy knows one answer for a file with no site. One with an admin address would cover finding 1 |

## The earlier reviews

The first round, at `44a78135d`, approved the change with seven should-fix findings.

| Asked for in the first review | Answer |
|---|---|
| Look at Caddy after the restart | Fixed. There is no restart any more. The script reloads and then asks Caddy what it serves |
| Validate before anything can load the file | Fixed. The fetched file is validated before the checkout moves. What remained was the first row of the next table |
| Close the gaps in the text test | Fixed for every change that opened the way. The whole file is still not validated in the tests (finding 8) |
| Name the right test for AC-3 | Fixed. All names in the plan match the test files |
| Say who is refused on a private instance | Fixed in the runbook and the story |
| Mend the workflow's comment | Fixed |
| Bring `integration.sh` in line with the new rule | Fixed, from reading and from the app's gate |

The second round, at `125fec0df`, approved the change with two should-fix findings.

| Asked for in the second review | Answer |
|---|---|
| Say that a file which can't be loaded stays on disk, where Caddy reads it at its next start | Fixed in both error lines and in the runbook |
| Refuse a valid file with no site before the reload | Fixed for a plain file with no site, before the checkout moves and before the reload. Finding 1 is what remains |

## After the third round

Two commits followed the third round, `3a3f18a70` and `739aa0d94`. They were written by the person who gave the reviewers their
briefs. No separate reviewer has read them.

- Finding 1 is made as the reviewer proposed. The check looks for a site's list of addresses, `"listen":[`, before the
  checkout moves, before the reload and after it.
- Finding 2 is made. A file refused for holding no site gets a line that says so.
- Note 11 is made. The tests' Caddy binds `127.0.0.1`.
- Note 12 is made. The comment says what the two failures leave on disk.
- Note 15 is made. The test's stand-in for a file with no site answers with an admin address and a log named `listen`.

What was run on them: `node test/brains-roll-script.test.js` gives 13 passed, and three of those fail against the script
at `d14fc6679`. The check alone, against Caddy 2.11.3 with no server started, passes the repo's file and refuses a file
with no site, one with only an admin address, one with only a log named `listen`, and a broken one.
`node test/read-access-doors.test.js` gives 23 passed and none skipped. The launcher suites and the lint pass.

## Breaks tried

In the third round, 12 changes were made to the new check and its two uses. The suite caught 10. One of the other two changes
nothing in effect. The last looks for a different word in what Caddy prints, and finding 15 is about that.

In the second round, 31 changes were made to the script, one at a time. The suite caught 30, and the other is finding 9. 20 changes were made to
`deploy/edge/Caddyfile` and run against the text tests alone, with neither Caddy nor nginx installed. Among them were the eight
that opened the way in the first round, and all eight were caught. Of the other twelve, four were not. Two are finding 8. One
drops the caller's cookie, which shuts owners out and opens nothing. The last removes the rule that hides the certificate
question from outside, which is older than this change.

## Not checked

- A host, Docker, compose, TLS, certificates across a reload, and the Caddy version on the host.
- That the host's Caddy image holds `wget`, which the last check uses. Without it each run would end with an error while the edge
  serves.
- A reload on Linux. The connections reset at the switch may differ there.
- Neo4j Browser in a real browser.
- CI on the pull request. No step in `test.yml` installs Caddy, so the reviewer expects the five real-Caddy tests to be
  skipped there.

## In the same commit

- [x] The story's `**Status:**` moves from `Draft` when this file is committed.
- [x] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.
