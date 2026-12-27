# Review of Story 3, the registry holds a brain's choices

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-27
**Diff:** `git diff 2f04632d9..a7fb05103`
**Story:** `engineering-team/stories/brains-launcher/3-the-registry-holds-a-brains-choices.md`
**Test plan:** `engineering-team/stories/brains-launcher/3-the-registry-holds-a-brains-choices.test-plan.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**APPROVED**, after the third round, on two conditions about the order of merging. The second round asked for five
changes and had no must-fix. Four of the five are made at `a7fb05103`. The fifth is answered by order: this change merges
after the app's Settings control for read access is on `staging`, and after the app's read-access gate.

## Quality gates

- [ ] `npm test` by the reviewer: not run. On the reviewer's machine its live suites can reach an instance, so there is no
      `gate:status` line to quote (OPEN.md row 294). The full run is CI's, on the pull request.
- [x] `node --test "deploy/launcher/test/*.test.js"` at `a7fb05103`: 210 passed, 0 failed.
- [x] Each run alone at `d2f4097bd`, all passed: `gate-result-record` 34, `ci-test-job` 15,
      `no-password-on-a-shell-command-line` 88, `operations/lifecycle/store-on-volume` 30. The third round changed no file
      they read apart from the runbook.
- [x] `bash scripts/harness-lint.sh` at `d2f4097bd`: clean, 0 violations.
- [x] CI on the pull request at `a7fb05103`: all seven checks passed.
- [ ] `test/brains-launcher-repo.test.js`: not run by the reviewer. It is CI's to run.
- [ ] `integration.sh`, `isolation.sh` and `security.sh`: not run. They need Docker or a host.

## Acceptance criteria

| Criterion | Held by |
|---|---|
| AC-1 a new brain is private | `brains.test.js`, `http.test.js` |
| AC-2 every path keeps the choices | `brains.test.js`, `compose.test.js` |
| AC-3 a forgotten choice stops the write | `render.test.js`, `compose.test.js`, `brains.test.js` |
| AC-4 an existing brain is marked private | `brains.test.js`, `control.test.js` |
| AC-5 a named brain stays public | `brains.test.js`, `config.test.js`, `control.test.js` |
| AC-6 it is said in three places | `http.test.js`, `control.test.js` |
| AC-7 the record wins over a hand edit | `brains.test.js`, `compose.test.js` |
| AC-8 the password stays where it is | `registry.test.js`, and `brains.test.js` for a brain that doesn't get ready |
| AC-9 the ready check on a private brain | `compose.test.js` |

## What was tried

- Updates with the launcher's own code and a stand-in for Docker: a failed pull, a stop in the middle, a brain that had
  failed earlier, one restored, one being destroyed, one whose container is gone. Each marked brain was named once.
- 16 forms of `launcher.json` in the second round. Nine stopped the launcher with no record written, two kept the brain
  open, and five counted as no list (finding 2).
- In the third round, the real `server.js` with six wrong files: no key, a misspelled key, `null`, a bare list, a name in
  the wrong letter case, a string for a list. Each time it printed one line that names the fault, exited with 1, left the
  registry file byte for byte the same and ran no `docker` command.
- The list's edges: a destroyed brain's name, a name already marked, and a right or a wrong list when nothing needs
  marking. In the last case the launcher starts and logs nothing.
- The real `server.js` with a wrong list. It exits before it opens its socket and runs no `docker` command.
- Three kinds of bad record, on Start fresh, Retry and Restore. No command was run and no data was deleted.
- Settings files with Windows line ends. The brains were marked and came up.
- 21 signed requests that name a read access or another choice. None changed a record.
- The app's own first-start code with this change, in both orders of arrival. ADR 0003 describes both correctly.

## Findings

As found in the second round, at `d2f4097bd`. The third round's answers follow the table.

| # | Severity | Finding |
|---|---|---|
| 1 | Should fix | A brain that was started with `private` and wasn't ready in time is listed as "still open until it is started again with Retry". It already has the new setting. The same line names a failed brain that has no container. The line, the runbook and AC-6 should say that such a brain may still be open. `deploy/launcher/lib/brains.js:146`, `deploy/RUNBOOK.md:211` |
| 2 | Should fix | A misspelled `keepPublicAtUpgrade` key, or a `launcher.json` that isn't an object, counts as no list, so every existing brain is marked private. The runbook should say that the key has to be spelled exactly and how to check that the launcher reads it. The launcher could also refuse such a file. `deploy/launcher/lib/config.js:42` |
| 3 | Should fix | The runbook says that a wrong list stops the launcher. It should also say that the page, Retry and `cli.js list` don't answer meanwhile, and how to go on: correct the file, let the launcher restart, start the update again. `deploy/RUNBOOK.md:127` |
| 4 | Should fix | Two rows of the test plan, and the two tests they name, state the earlier rule: that a wrong list keeps no brain open, and that an unknown name is only logged. Both stop the launcher now. `deploy/launcher/test/config.test.js:70`, `deploy/launcher/test/brains.test.js:833` |
| 5 | Should fix | The row of a closed brain says that its owner can change that in the brain's own settings. The app has a route for it and no screen yet, so the sentence should wait for one. `deploy/launcher/public/page.js:97` |
| 6 | Note | `startedReadAccess` outlives a step back to an older launcher, so "closed" can be out of date until the next update succeeds |
| 7 | Note | The row of a stopped brain says "at its next update". Restore is what applies the setting |
| 8 | Note | A name on the list that is already marked has no effect, and no log line says so |
| 9 | Note | A date that contradicts the read access isn't refused. Only a hand edit makes one |
| 10 | Note | A stopped brain on the list can pass its grace period between the operator's check and the update. The launcher then stops on its name |
| 11 | Note | `cli.js list` doesn't show when a brain was made, which the runbook's rule about who may be listed needs |
| 12 | Note | Some rules have no test that can fail: a destroyed brain's name on the list, a closed brain that fails later, and what the marking's log lines may hold |
| 13 | Note | The runbook offers a hand run on `main` right after the sentence that limits which branch may be used |
| 14 | Note | ADR 0003 point 7 is written as if it were built. The story puts it out of scope. The story also says that a later story fills in the firmware field, which already holds `'v1'` |

## The third round

Reviewed at `a7fb05103`. The whole diff from `d2f4097bd` was read.

| Finding | Answer |
|---|---|
| 1 | Fixed. The update's line and `cli.js list` say "not confirmed closed" for a failed brain, and the runbook says that it may still be open and that Retry settles it |
| 2 | Fixed by a stricter rule. When a record needs marking, the key has to be there, and `[]` is how to keep no brain open. A missing or misspelled key stops the launcher before it marks anything. So does a `launcher.json` that isn't an object, at every start. One form is left: the key given twice, where the parser keeps the last one. The runbook says that the key appears once and gives a command that prints what the launcher will read |
| 3 | Fixed. The runbook says what doesn't answer while the launcher is stopped, that Caddy isn't restarted meanwhile, and how to go on |
| 4 | Fixed. Both tests and both rows state the rule as it is |
| 5 | Answered by the order of merging. The pull request says that it merges after the app's Settings control is on `staging` |
| 7, 8, 9 | Fixed, each with a test: the stopped brain's row names Restore, a listed name that is already marked is logged, and a date that contradicts the read access is refused |
| 10 | The runbook says to check the names again on the day |
| 12 | Ten tests added. Each of the ten changes they were written for now turns a test red |
| 13, 14 | Fixed in the runbook, ADR 0003 and the story |
| 6, 11 | Left as they are |

Eight changes were made to the third round's code, one at a time: a missing key keeps no brain open again, a failed brain
reads "not closed yet", each of the two contradicting dates is allowed, the stopped brain's row names the update, the
failed line says "still open", a file that isn't an object is accepted, and an already marked name isn't logged. Each one
turned at least one test red.

## The first round

Reviewed at `1d0239fe2`: one must-fix, five should-fix and nine notes.

| Found | Answer |
|---|---|
| Must fix: a brain was called closed as soon as it was marked | Fixed. The list, the row and the update's last lines go by `closedByUpgradeDone`. Finding 1 is what is left |
| Should fix: an unknown name on the list was only in the launcher's log | Fixed by a stricter rule. A wrong name or a wrong type stops the launcher before it marks anything. Finding 2 is what is left |
| Should fix: Windows line ends stored a value that later writes refused | Fixed, with a test |
| Should fix: old data was deleted before the record was checked | Fixed, with a test |
| Should fix: the row is true only with an image that reads the setting | Answered by the order of merging: the app's gate first |
| Should fix: missing tests | Added. Each of the breaks they were written for now turns a test red |
| Notes: the firmware field, the log line at every start, names left on the list, both dates, the caller-less method, the sentence about an older launcher | Fixed in the code, ADR 0003 or the runbook |
| Notes: one write for each brain, a registry entry that isn't a record, where a replaced hand edit is named, `writtenChoices` | Left as they are |

## Breaks tried

The 16 changes that went unseen in the first round were tried again. 12 now turn a test red. Two of the other four change
nothing a caller can see. The other two are the log line for a missing or empty list and a read access in the service's own
options, which no request can reach.

33 new changes were aimed at the code of the second round. The suites caught 23. The other 10 are mostly finding 12. One of
them is harmless, because the renderer makes the same check before it writes.

## Not checked

- Real Docker and Compose, Caddy, a browser and a host.
- `deploy/host/roll-brains.sh` was read and not run.
- The app's screens were read in its source, not opened.
- The full gate, by the reviewer.

## In the same commit

- [ ] The story's `**Status:**` moves from `Draft` when this file is committed.
- [ ] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.
