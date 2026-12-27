# Review of Story 34, the owner opens and closes a brain in Settings

**Reviewer:** acting as Reviewer, separate from the author. The reviewer wrote none of the diff.
**Date:** 2026-12-27
**Diff:** `git diff 700599ac0..bcf21d297`
**Story:** `engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md`

## Verdict

**APPROVED**, after the second round and a look in a browser. The first round found one must-fix and three should-fix
at `02edad0d2`. All four are answered at `876319e03`. The browser spec then passed, and a look at the page found two
faults of appearance, which are fixed at `bcf21d297`.

The route does what the record says. In every request tried, only the owner and a direct-local caller changed the setting,
and only they and an admin could read it.

## Quality gates

- [ ] `npm test` by the reviewer: not run. The full run is CI's, on the pull request.
- [x] At `876319e03`, each run alone by the reviewer, all passed: `read-access-switch` 23, `read-access-policy` 39,
      `read-access-notice` 7, `read-access-gate` 24, `read-access-sweep` 16, `publish-switch-owner` 32,
      `openapi-coverage` 13, `openapi-document` 11, `app-build` 9.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] `tests/brainstorm/read-access-switch.spec.js` at `bcf21d297`, run by the reviewer in Chromium against the built UI:
      8 passed. At that commit `read-access-switch` has 24 tests, all passed.

## Acceptance criteria

| Criterion | Result |
|---|---|
| AC-1 the place and the words | Met. Held by `read-access-switch` |
| AC-2 the state | Met. Held by `read-access-switch`, with both failures in one test |
| AC-3 it asks once | Met. Held by `read-access-switch`, apart from real focus and keys |
| AC-4 an admin sees it | Met. Held by `read-access-switch` and `read-access-policy` |
| AC-5 after a save | Met. Held by `read-access-switch` |
| AC-6 the notice follows | Met. Held by `read-access-switch` |
| AC-7 the docs | Met |

## What was tried

- 160 requests to the app that `src/app.js` builds, on a private brain and on a public one. The callers were the owner, an
  admin, a guest, a signed-out caller, a local caller, and three from another origin. They asked `GET`, `HEAD`, `PUT`,
  `POST`, `PATCH` and `DELETE` on the route, other spellings of its path, and the check route.
- What an admin's answer holds: the mode, its source, and the mark and date of an upgrade, as Decision 5 says.
- The control with a lost answer, a failed read, an ended session, a save in the notice after a refused one, and a tab
  that is left and opened again during a save.
- Both users of `readAccessSaved.js`, by reading. Each stops listening when it goes.

## Findings

As found in the first round, at `02edad0d2`. The second round's answers follow the table.

| # | Severity | Finding | Smallest fix |
|---|---|---|---|
| 1 | Must fix | When the answer to a save is lost and the read after it fails too, the control keeps the earlier choice marked and enabled. The server may hold the other one. AC-2 says that neither choice is shown as in force when the setting can't be read. `ui/src/pages/settings/ReadAccessSwitch.jsx:70-81` | Clear the shown state when a read fails, and add a test with both failures |
| 2 | Should fix | The words "Only me and my admins" and "Only you and your admins can read it after this" cover the whole brain. `docs/CONFIGURATION.md` says that the setting governs the app's pages, files and API, and names two parts that come with other stories. ADR 0012 Decision 4 says that the words come last | Land this after those stories, or say in ADR 0015's Consequences that the words go ahead of them and why |
| 3 | Should fix | The line that says why a save failed stays after a later save in the notice has worked. `ReadAccessSwitch.jsx:85` | Clear the line when the control hears of a save, and add a test |
| 4 | Should fix | No test holds that the control and the notice stop listening when they go | One test that mounts, unmounts, says a save and counts the requests |
| 5 | Note | Escape answers the question only while the focus is inside it. The question isn't modal, so Tab leaves it. ADR 0015 Decision 3 says "Escape gives that answer" without that limit | Say so in the record, or listen on the whole control |
| 6 | Note | The question has a role, a name and a focus of its own. The publish switch's has the role `alert` and leaves the focus where it was. `ConfirmDialog` has none of these | None needed here |
| 7 | Note | The arrow keys choose in a group of radio buttons, so one press opens the question. Nothing is sent | Try it in a browser |
| 8 | Note | After a failed first read the control stays disabled until the tab is opened again | None needed |
| 9 | Note | "This is how this brain started" also shows when the source is a first-start record or a conf file that can't be read | None needed |
| 10 | Note | The suite compares the copy constant and doesn't look for other sentences on the control. None is there today | Compare the control's whole text in one state |
| 11 | Note | `src/api/openapi.yaml:5104` is not wrapped as its neighbours are, and no test holds the `403` sentence of the `GET` | Wrap it |

## The second round

Reviewed at `876319e03`. The whole diff from `02edad0d2` was read.

| Finding | Answer |
|---|---|
| 1 | Fixed. When a read fails, neither choice is shown, both are disabled and an open question closes. A later good read shows the server's state again. One test holds the case with both failures |
| 2 | Answered in ADR 0015's Consequences: the control reaches `staging` ahead of the two parts that `docs/CONFIGURATION.md` names, and that doc, the runbook and the launcher's page keep their words until those parts are done. No word of the copy changed |
| 3 | Fixed, with a test. The control drops the line when it hears of a save, then reads |
| 4 | Fixed. One test for the control counts requests after it has gone, and one for the notice counts listeners |
| 5 | The record now gives Escape's limit |
| 11 | Fixed, and a test holds the `401` and `403` sentences |
| 6 to 10 | Left as they are |

One more change came with the round. When the answer to a save is lost and the read after it fails too, the control no
longer says that the save failed, because it can't tell. It says only that the setting couldn't be read. A test holds the
three cases: refused, lost and then read, lost and then not read.

Nine changes were made to the code at `876319e03`, one at a time: a failed read keeps the earlier choice, the old failure
line stays, the control says a save failed when it can't tell, an admin sees the starting line, the starting line shows
for a settings file that can't be read, an admin's answer to an open question is sent, a second save starts during a
save, an admin's `GET` is refused again, and an admin may `PUT`. Each one turned a test red.

## The look in a browser

The built UI was served by itself, and the browser spec ran against it with every `/api` route mocked. It passed 8 of 8 at
`876319e03`. Pictures of the page as the owner, as an admin and on a narrow screen showed two faults that no test saw:

- An admin could not tell which choice was in force. A browser greys out the dot of a disabled radio button.
- The question's two buttons were bare browser buttons that touched. Their class has no rule in the app's styles.

At `bcf21d297` the radio button is drawn by the control's own style file, the choice that is not in force is dimmed when
the control is disabled, and the two answers use the app's button classes with a gap. The Node suite and the browser spec
hold each of these. The spec passed 8 of 8 again, and the pictures were taken again and read right. The page was looked at
in the dark theme only.

## Breaks tried

38, one at a time, in a copy: the component, the helper, the notice, the route table, the tab, the docs and the record. The
suites caught 28. The other ten:

- Three are finding 4, and one is finding 10.
- Two are sentences in the API document, and one is a comment.
- One takes the owner test out of `save()`. `choose()` and the disabled choices still hold an admin back, and the server
  refuses the save.
- One lets the browser keep an answer (`cache: 'no-store'` taken out).
- One counts a refused save as saved when the state already matches it.

## The browser spec

Read against the component, it should catch what the Node suite can't: real focus on the safe answer and back on the choice
in force, a real Escape, the names a screen reader gets, and the order on the page. It has no arrow keys, no Tab out of the
question, no save under way, no lost answer, no failed read, and no save made in the notice.
