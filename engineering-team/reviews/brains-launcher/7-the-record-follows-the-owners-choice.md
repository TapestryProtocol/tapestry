# Review of Story 7, the record follows the owner's choice

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Written down by:** the reviewer
**Date:** 2026-12-28
**Diff:** `git diff 5f30cae38..e550d3f0d`
**Story:** `engineering-team/stories/brains-launcher/7-the-record-follows-the-owners-choice.md`
**Test plan:** `engineering-team/stories/brains-launcher/7-the-record-follows-the-owners-choice.test-plan.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Verdict

**CHANGES_REQUESTED**, for finding 1. The question, the check of the answer and the order in an update are sound.

Three conditions stay after the fix:

1. Not run against a real launcher and brain. Docker was a stand-in in every run.
2. The full gate in CI passes on the pull request.
3. After the merge, someone reads the first update's output on the host and looks at each brain it names.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] `node --test "deploy/launcher/test/*.test.js"`: 247 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations. It ran on an exported copy with no git history.
- [ ] `test/brains-launcher-repo.test.js`: not run whole by the reviewer. The new test's patterns were run alone on the runbook, and
      they match.
- [ ] `integration.sh`: not run. It needs Docker.

## Acceptance criteria

| Criterion | State |
|---|---|
| AC-1 the launcher asks in time | Met for an update, a destroy, and Retry of a brain that never ran |
| AC-2 the owner's choice is written down | Met, for both values. The files follow in the same update |
| AC-3 nothing else changes the record | Met for the record. Finding 1 is what an unchanged record can lead to |
| AC-4 it never blocks | Met in part. No silence stops anything. The output leaves out a brain whose owner changed the choice (finding 2) |
| AC-5 Start fresh keeps the choice | Met when the brain answered at its destroy. Not met otherwise (finding 1) |
| AC-6 the runbook says how current the record is | Met |

## What was tried

The reviewer ran the launcher's own code with its compose backend. The question went through a real `curl` on loopback to the app's
own gate, sign-in rule, read-access routes and policy. Docker was a stand-in that started and stopped that small app.

- A brain whose owner opened it was recorded as public at the next update, and restarted once. The update after that restarted nothing.
  Closing it went the same way.
- 23 kinds of answer that aren't the owner's `public` were given to a brain with a private record. Among them were nothing, a page of
  HTML, a wrong case, extra text, an error, a timeout, and `public` from each of the other five sources. The record and the files
  stayed private every time.
- The same answers left a public record, set by the owner, as it was.
- An image without the route counted as no answer. The update after the one that started it restarted nothing.
- A brain that the upgrade had marked as closed, and that its owner then opened, stayed open through a restart of the launcher and
  another update.
- When the owner closed the brain between the question and the rewrite, the brain was private at once, and the record followed at
  the next update.

## Findings

| # | Severity | Finding |
|---|---|---|
| 1 | Must fix | Start fresh builds the new brain from the record, also when the last question got no usable answer. An owner opens a brain, an update records that, and the owner closes it again. If the brain can't answer when it is destroyed, or answers `private` with the source `unreadable`, the record still says public. Start fresh then makes a public brain, though the owner's last choice was private. Retry of a brain that never got ready does the same. Before this change it made a private one. The new brain is empty, and the ADR accepts the last answer for a brain that is down, but not in so many words for this case. A fix: use a public record for a new brain only when the last question was answered with `public`, and otherwise create it private. `deploy/launcher/lib/brains.js:97`, `:109`, `:124`, `:358` |
| 2 | Should fix | When an update records an owner's choice, its output says nothing. Only the launcher's log does. AC-4 and the ADR's point 7 ask for the brain's name in the output. `deploy/launcher/lib/brains.js:104` |
| 3 | Should fix | No test fails when one brain's answer is written to every record. The code is right. A second brain in the owner's-choice test would hold it. `deploy/launcher/test/brains.test.js:1199` |
| 4 | Should fix | No test fails when Retry builds from the choices it read before the question. The code is right. The test looks at the order alone, and could look at what `create` is given. `deploy/launcher/test/brains.test.js:1166` |
| 5 | Note | The test `update, restore, Start fresh and both retries write what the record holds, for each value` expects a public brain after a fresh start with no answer. It changes with finding 1 |
| 6 | Note | A changed choice restarts the brain once, at its next update, also with the same image. That follows from AC-2 |
| 7 | Note | A destroy and a Retry log nothing when the question gets no answer |
| 8 | Note | Retry of a brain that has run, and the launcher's own start, write the files without asking. The owner's saved choice wins inside the brain, and the next update puts the record right |
| 9 | Note | The list of sources is written twice, in `lib/brains.js` and `backends/compose.js`, and no test compares it with the app's. A source the launcher doesn't know counts as no answer |
| 10 | Note | The runbook test passes when one of the three moments is named. It could ask for all three |
| 11 | Note | `node test/brains-launcher-repo.test.js`, as the test plan has it, runs no test, because the file only exports its runner. The plans of stories 3 and 9 have the same line |
| 12 | Note | The ADR still speaks of "a later change" and of `syncChoices`. The function is `syncReadAccess` |
| 13 | Note | The runbook's sentences on read access stand in the row about publishing outside, where a reader may not look for them |

## Breaks tried

27 changes were made to the new code, one at a time, and run against the `brains`, `compose` and `control` suites. The suites caught 22.
Two of the other five are findings 3 and 4. Two change nothing in effect, because the backend already makes the same check and never
throws. The last gives the notice about a closed brain an older value.

The fix proposed in finding 1 was tried on a copy. Both cases and the Retry came back private, a brain its owner had left open came back public, and the
test of finding 5 was the only one that failed.

## Not checked

- A host, Docker, compose, and a brain with its whole app.
- The launcher's page in a browser.
- CI on the pull request.

## In the same commit

- [ ] The story's `**Status:**` stays `Draft` until the changes are made and reviewed.
- [ ] The story's `Review:` line names this file.
- [x] Firmware reinstall: not needed. No concept definition changed.

## Second round

**Reviewer:** a second reviewer, separate from the author and from the first round. The reviewer wrote none of the diff.
**Date:** 2026-12-28
**Diff:** `git diff e550d3f0d..eafc3f993`, read with the whole change, `git diff 5f30cae38..eafc3f993`

### Verdict

**CHANGES_REQUESTED**, for finding 14. It is rare. Findings 1 to 5 are settled, and every create that follows a purge now
starts private.

The three conditions of the first round stay: not run against a real launcher and brain, the full gate in CI, and a look at the
first update's output on the host.

### What was asked for, and what was done

| Finding | Done at `eafc3f993` |
|---|---|
| 1 | Settled with a simpler rule than the one proposed: a brain that starts over with empty data starts private, whatever its record said. `runCreate` sets the record to private and clears both marks, after the question and before the purge |
| 2 | The update's output names the brain, the choice, and what the record said |
| 3 | A test with four brains. It fails when one answer is written to every record |
| 4 | A test that looks at what `create` is given. It fails when Retry uses the choices from before the question |
| 5 | The test now expects private from the two paths that delete the data, and the record's value from the others |

### Quality gates

- [x] `node --test "deploy/launcher/test/*.test.js"`: 254 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations, on an exported copy with no git history.
- [ ] `test/brains-launcher-repo.test.js`: not run whole. The changed test's patterns were run alone on the runbook, and they match.
- [ ] `npm test` and `integration.sh`: not run by the reviewer.

### What was tried

The launcher's own code ran with its compose backend and a stand-in for Docker.

- The two cases and the Retry of finding 1, against the app's own gate, routes and policy: all three came back private.
- First launch, Start fresh, Retry, and a name used again after a destroy or after the sweep: all private.
- A purge that failed before or after the volumes went, and a launcher restart at five moments of a Start fresh: private after the
  Retry that follows.
- An owner's choice of public stayed through an update, a restart of the launcher, and a Retry that keeps the data. A second update
  restarted nothing. The publish and firmware choices stayed through a Start fresh.

### Findings

| # | Severity | Finding |
|---|---|---|
| 14 | Must fix | Restore, an update and the launcher's own start build from the record and expect the data to be there. Seen when a sweep failed after deleting a brain's data and a Restore still got in, which took a clock that stepped back or a click in the last moment of the grace period: the brain came back empty with the read access of its old record. A fix: set the record to private before the sweep's purge. Tried on a copy: every case came back private and all 254 tests passed. The finding also asked about data removed outside the launcher. AC-5 names only data that the launcher deletes, so that part is a question of scope for the story. `deploy/launcher/lib/brains.js:149`, `:422`, `:456`, `:511` |
| 15 | Should fix | No test fails when the rule is applied before the question. A Retry of a brain that answers public would then start public. The code is right. A Retry test with that answer would hold it. `deploy/launcher/lib/brains.js:133` |
| 16 | Should fix | Story 3's user-facing description still says that a brain's choices last through a fresh start. The sentence added under its AC-2 doesn't reach it |
| 17 | Note | The ADR's Consequences and its list of tests still give the old rule for a purge. The sentence added to point 7 says that it replaces them |

Notes 6 to 13 of the first round stand as they were. For note 10, the runbook test gained a check for the new sentence, and it
still passes when only one of the three moments is named.

### Breaks tried

17 changes were made, one at a time, and run against the `brains`, `compose` and `control` suites. The suites caught 15. One of the other
two is finding 15. The last applies the rule after the purge, and no effect of it was found.

### Not checked

- A host, Docker, compose, and a brain with its whole app.
- The launcher's page in a browser.
- CI on the pull request.

## Third round

**Reviewer:** a third reviewer, separate from the author and from the first two rounds. The reviewer wrote none of the diff.
**Date:** 2026-12-28
**Diff:** `git diff eafc3f993..0217cdc5a`, read with the whole change, `git diff 5f30cae38..0217cdc5a`

### Verdict

**PASS**, with nothing that has to be fixed first. In every run, a brain that the launcher started on empty data after deleting
the old data started private.

These conditions stay:

1. Not run against a real launcher and brain. Docker was a stand-in in every run.
2. Data removed outside the launcher is outside this story, and the story says so.
3. The full gate in CI passes on the pull request.
4. After the merge, someone reads the first update's output on the host and looks at each brain it names.

### What was asked for, and what was done

| Finding | Done at `0217cdc5a` |
|---|---|
| 14 | Settled for every deletion by the launcher. `purgeAsPrivate` holds the only call that deletes a brain's data, and it sets the record to private and clears both marks first. Start fresh, Retry, a destroy with no grace period and the sweep all go through it. The rest of the finding is ruled outside the story |
| 15 | A Retry test with a brain that answers public. It fails when the rule is moved above the question |
| 16 | Story 3's description now says that read access goes back to private when a brain starts over with empty data |
| 17 | Stands as it was |

### Quality gates

- [x] `node --test "deploy/launcher/test/*.test.js"`: 258 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations, on an exported copy with no git history.
- [ ] `test/brains-launcher-repo.test.js`: not run whole by the reviewer.
- [ ] `npm test` and `integration.sh`: not run by the reviewer.

### What was tried

The launcher's own code ran with its compose backend and a stand-in for Docker.

- The second round's case of a sweep that fails after the data is gone, with a Restore that still gets in: the brain came back
  private, both when the click came in the last moment and when the clock stepped back.
- A launcher restart after the record changed and before the data was deleted, in a sweep and in a destroy with no grace period:
  the record was private after the restart.
- Restore at the same time as Start fresh, and at the same time as a sweep: no empty brain came up public.
- A Retry of a brain that answers public from its owner: the new brain was private, as AC-5 says.
- A deletion that failed with the data still there, then a Restore, with the app's own gate, routes and policy. An owner's saved
  choice held, for public and for private. A brain that the upgrade had left open, and whose owner had never saved a choice, came
  back private. Its owner could open it, and the next update recorded that.
- After those Restores the log had no notice of a hand edit, and the publish and firmware choices were unchanged. The next update
  restarted only the brain whose owner's choice was public, once, to write that choice to its files.

### Findings

| # | Severity | Finding |
|---|---|---|
| 18 | Should fix | No test fails when `purgeAsPrivate` replaces a `writtenChoices` that is already on the record. The code is right. With that break, a brain whose owner's choice was recorded at its destroy, and whose deletion then failed, gets a false notice of a hand edit at a Restore. A test of that case would hold it. It can follow in a later change. `deploy/launcher/lib/brains.js:126` |
| 19 | Note | Only the test that reads the source holds the order inside `purgeAsPrivate` when the function sets the record even after a failed deletion. A test that stops the launcher during the deletion would hold it by behaviour. `deploy/launcher/test/brains.test.js:1486` |
| 20 | Note | The sweep now writes the registry before it deletes. When the registry can't be written, as on a full disk, it deletes nothing and tries again at the next sweep. `deploy/launcher/lib/brains.js:124` |
| 21 | Note | Older than this change: when Restore and Start fresh both wait for the disk check and Restore goes first, the brain comes back with its data but is marked as never having run. If it fails later, Retry deletes that data. The new brain is private. `deploy/launcher/lib/brains.js:412` |

### Breaks tried

18 changes were made, one at a time, and run against the `brains`, `compose` and `control` suites. The suites caught 16. One of the
other two is finding 18. The last removes the check for a record with no choices, and no effect of it was found: such a record is
settled when the launcher starts, and a create refuses it before the deletion.

### Not checked

- A host, Docker, compose, and a brain with its whole app.
- The launcher's page in a browser.
- CI on the pull request.

## After the third round

Written by the author's side, not by a reviewer.

- Finding 14's text was shortened before this file was committed. It keeps the case the launcher causes and the question of
  scope. Data removed outside the launcher is outside the story, and the story's "Out of scope" says so.
- Finding 18 (a test for `writtenChoices` in `purgeAsPrivate`) and finding 21 (Restore and Start fresh clicked together)
  are not made here. Each goes to a later change of its own.
- The story's `**Status:**` and `Review:` line are set in the commit that adds this file.
