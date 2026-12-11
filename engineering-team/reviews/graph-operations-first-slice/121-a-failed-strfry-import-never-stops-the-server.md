# Review: Story 121, a strfry import that can't be written to never stops the server

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff origin/staging...06a7abcb8` (the story's two commits: `3aa7f4f38`, the tests, then `06a7abcb8`, the code).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/strfry-import-never-stops-the-server.test.js`: 6 passed, 0 failed, in under two seconds.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports L1: this review is PASS WITH FIXES and the story's status is still In progress. The status is left for whoever closes the story.
- [x] The suite fails without the fix, in part. With the one-line listener removed, SE1, SE2 and SE5 failed in 4 runs of 4 and the guards SE0 and SE3 passed. SE4 passed in all 4, and in 28 more runs of its case alone (20 one after another, 8 at once). Finding 1.
- [x] The reviewer read the whole diff, the story, its test plan, `src/lib/answer-failure.js`, and the two places the story names as prior art, `src/lib/cypher-shell.js:133` and `src/operations/catalog/export/_send.js:88`.
- [x] 50 mutation runs, each applied to the worktree, run, and put back with `git checkout`. Section Mutations lists them. `git status --short` shows only this file.
- [x] Probes outside the suite: a script in a scratch folder that loads the handler as the suite does and publishes through the real `exec` with an empty `PATH`, at event sizes from 9 to 200,000 characters, with and without the listener. Finding 1 uses them.
- [x] No run left `~/.tapestry/lmdb` behind.
- Machine: macOS, Node 24.22.3, no `strfry` on `PATH`.

## Spec adherence

- [x] **The fix.** `exec` calls back from the child's `close`, which waits for the exit and for stdout and stderr to close, not stdin; its handler returns early once it has run. So the callback comes once whatever happened to stdin, and the promise settles once, from it. The listener is added in the same turn as `exec` and before the write, so an `error` from stdin finds it in either order: the probe's 200,000-character events fail the write every time, and each of 20 publishes answered the failure with the process alive. A promise that never settles would need `exec` never to call back, which the change doesn't touch, and the 10-second timeout still applies. The success path is as it was: the listener takes `error` only.
- [x] **AC1.** SE1 (write fails, then the exit) and SE2 (the exit, then the write fails) each hold one answer, status 200, the body every other failed import gives, no brain write, and a live process. P1, P6, P8, P10 and P17 to P23 are killed.
- [ ] **AC2.** Holds on the build: SE4's 200 publishes each answer the failure, and so do 20 probe publishes of 200,000-character events. SE4 doesn't fail without the fix on this machine, so no test shows the real `exec` path stopping the process before the fix. Finding 1.
- [x] **AC3.** SE3 holds one success answer carrying the sent event, the event written once as one JSON line, the command `strfry import`, and one brain write. P12 to P15, P18, P25, P26 and P28 are killed.
- [x] **AC4.** SE1 holds that the failure line gives `exit 127`. P4 (the listener rejects with the stream's error, logged `unexpected`) and P22 are killed by it. The pattern matches `cypher-shell.js` and `_send.js`.
- [x] **The other sites.** The story's list of seven is complete and each entry is right. Grep under `src/` for `stdin.write`, `stdin.end(`, `.pipe(` and `.stdin` finds those seven with no listener, the four the story names as already listening, and publishEvent.js. `io.js`'s child is `strfry import --no-verify`; `io.js`, `profileState.js`, `normalize/index.js` and `normalize/helpers.js` are loaded by routes or handlers in the server. The three nip85 files are scripts: `brainstorm-publish-kind30382.js` is started with `spawn('node', …)` by `src/api/export/nip85/commands/kind30382.js`, and the other two by `publishNip85.sh`, so a stop there ends the script, not the server. Finding 3 adds one fact to the table.
- [x] **Hard rules.** No person's name, no task id and no machine path is in the added lines or in the two commit messages.

## Findings

### Blocking

None. The fix is one line, it is right in both orders, and nothing on the success path changed.

### Non-blocking

1. **Medium. SE4 doesn't fail without the fix here: what triggers the EPIPE is the event's size, not a race.** Test plan, SE4 row and target 1; the tests commit's message; the story's Background. With the listener removed, SE4 passed 33 runs of 33. The probe found the line: an event of up to 60,000 characters never failed the write (150 publishes at each size), and every run with events of 66,000 or more stopped the process, 9 runs of 9, a run of one publish among them. A small event goes into the pipe's buffer before the shell has started, and nothing fails when the shell then exits. An event larger than the buffer (64 KiB on macOS and on Linux) is written in parts, and the part after the shell's exit gets EPIPE. That fits the incident: 23 letters failed as they should and one stopped the server. The plan's "4 runs of 4 on staging" wasn't reproduced here. Fix, tests only: SE4's events carry content of 70,000 characters (`content: 'x'.repeat(70000)`), or a new case publishes 20 such events after the 200 small ones. With that change and the listener removed, SE4 failed 4 runs of 4 (S7); with the listener, it passed (S8). Then the plan's SE4 line and target 1 say SE4 fails every run, and the story's Background names the size.

2. **Low. Mutation target 3 names SE2, which doesn't catch it.** Test plan, target 3. P4, the listener rejecting with the stream's error, is killed by SE1 alone. In SE2 the exit rejects first, and a second reject is ignored, so the answer and the reason are the exit's. Fix: target 3 names SE1, and says why SE2 can't see it.

3. **Low. The story's table doesn't say which sites fail for certain.** Story, "Other places". The three nip85 scripts write every event of a run into one stdin, so a run of more than about 64 KiB on an instance with no strfry stops the script every time. The four in the server stop it for one event over that size. Fix: a sentence under the table saying so, so the follow-up story starts from the trigger.

4. **Low. The registry entry has no comment of its own.** `test/registry.js:315`. It sits inside the block for security-auth-exposure #14, between `answer-failure.test.js` and `failure-answers-scan.test.js`, so the comment above it describes another story. Fix: move it out of that block with a one-line comment naming graph-operations-first-slice #121, as its neighbours do.

### Left

1. **P2, P3, P7 and P11 are caught by SE5 alone.** P2 and P3 (the listener after the write or after `end()`) change no behaviour, since a stream emits `error` on a later turn; the plan says so. P7 (`once`) changes none either, since a stream emits `error` once. P11 (a process-wide `uncaughtException` handler in place of the listener) would pass SE1 and SE2 and hide every other uncaught error; SE5 is the test that stops it.
2. **The stand-in's exit-first order calls back from inside `write()`.** Real `exec` never does. S4, a callback a turn later and the EPIPE a turn after that, also fails SE2 without the listener, so the order holds either way.
3. **An exit 0 after a failed write would answer success.** That needs strfry to exit 0 without reading its input. The handler already notes that exit 0 doesn't prove the event was accepted, so this adds nothing new.
4. **P27, the import's timeout dropped, survives.** No test holds the 10-second timeout, and the story doesn't touch it.

## Mutations

Ids: P in `publishEvent.js`, T in the suite's assertions (each with the source mutant it is meant to catch, or alone to show it runs), S in the suite's stand-in and SE4's events. Each ran against `node test/strfry-import-never-stops-the-server.test.js`.

50 runs. Of the 30 P runs, 28 were killed; the two survivors change nothing the story asks for. Of the 12 T runs, five show the dropped assertion is the only test that catches its paired mutant, which is what it is for. Of the 8 S runs, 7 were killed, and S8 is the build control for finding 1's fix.

| Id | The change | Result | Tests that failed |
|---|---|---|---|
| P1 | the listener removed | killed | SE1, SE2, SE5 (SE4 passed) |
| P2 | the listener after the write | killed | SE5 |
| P3 | the listener after `end()` | killed | SE5 |
| P4 | the listener rejects with the stream's error | killed | SE1 |
| P5 | the listener resolves | killed | SE1 |
| P6 | the listener on the child, not its stdin | killed | SE1, SE2, SE5 |
| P7 | `once` in place of `on` | killed | SE5 |
| P8 | listens for `close`, not `error` | killed | SE1, SE2, SE5 |
| P9 | the listener added inside `exec`'s callback | killed | SE1 |
| P10 | the write in a try/catch, no listener | killed | SE1, SE2, SE5 |
| P11 | `process.once('uncaughtException')` in place of the listener | killed | SE5 |
| P12 | the event not written | killed | SE1, SE2, SE3, SE5 |
| P13 | the event written twice | killed | SE3 |
| P14 | no newline after the event | killed | SE3 |
| P15 | `end()` not called | killed | SE3 |
| P16 | the event written with `end(eventJson + '\n')` alone | survived | equivalent |
| P17 | `resolve()` when the callback has an error | killed | SE1, SE2, SE4 |
| P18 | `reject` on a good import | killed | SE3 |
| P19 | the failure answered 500 | killed | SE1, SE2, SE4 |
| P20 | the failure body's sentence changed | killed | SE1, SE2, SE4 |
| P21 | the label `publish event` | killed | SE1, SE2 |
| P22 | a new Error answered in place of the exit's | killed | SE1, SE2 |
| P23 | the catch falls through to the success answer | killed | SE1, SE2, SE4 |
| P24 | the brain-write hook run before the import | killed | SE1, SE2, SE3, SE4 |
| P25 | the brain-write hook run twice | killed | SE3 |
| P26 | the success answer without the event | killed | SE3 |
| P27 | the import's timeout dropped | survived | Left 4 |
| P28 | the command `strfry import --no-verify` | killed | SE3 |
| P29 | the listener throws the error | killed | SE1, SE2 |
| P30 | the listener destroys stdin and the callback never rejects | killed | SE1, SE2, SE4 |
| T1 | the reason check dropped, with P4 | survived | sole guard of AC4 |
| T2 | the failure-line and reason checks dropped, with P21 | survived | sole guard of the label |
| T3 | the brain-write count in SE1 and SE2 dropped, with P24 | killed | SE3, SE4 |
| T4 | SE3's brain-write count dropped, with P25 | survived | sole guard |
| T5 | SE5's order check dropped, with P2 | survived | sole guard |
| T6 | SE5's order check dropped, with P3 | survived | sole guard |
| T7 | the answered-once check dropped, with P23 | killed | SE1, SE2, SE4 |
| T8 | `settle()` takes no time, with P1 | killed | SE1, SE2, SE5 |
| T9 | `settle()` takes no time and no exit-status check, with P1 | killed | SE1, SE5 (SE2 passed) |
| T10 | SE5 matches any `.on('error'`, with P6 | killed | SE1, SE2 |
| T11 | the expected failure body changed, on the build | killed | SE1, SE2, SE4 |
| T12 | SE0's Writable given a listener, on the build | killed | SE0 |
| S1 | write-first: no EPIPE, with P1 | killed | SE2, SE5 |
| S2 | exit-first: no EPIPE, with P1 | killed | SE1, SE5 |
| S3 | write-first: the exit never reported, on the build | killed | SE1 |
| S4 | exit-first: callback a turn later, EPIPE a turn after, with P1 | killed | SE1, SE2, SE5 |
| S5 | exit 127 given as exit 1, on the build | killed | SE1, SE2 |
| S6 | a good import that never calls back, on the build | killed | SE3 |
| S7 | events of 70,000 characters, with P1 (4 runs) | killed | SE1, SE2, SE4, SE5, 4 of 4 |
| S8 | events of 70,000 characters, on the build | survived | control for finding 1 |

T9 shows `settle()` and the exit-status check each hold SE2 when the other is gone.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review: `daa9d9414` (the suite and its registry entry) and a docs commit (the story, the test plan and this table). The suite has 6 tests, all passing on the build in 3 runs of 3. With the listener taken out, SE1, SE2, SE4 and SE5 fail in 3 runs of 3.

| Finding | What it became |
|---|---|
| 1 | SE4 publishes 200 small events and then 20 whose content is 70,000 characters. The plan's SE4 row and target 1 say SE4 fails without the fix every run, and why. The story's Background says the size decides it: an event over 64 KiB fails every time, a smaller one on some runs. AC2 names both. |
| 2 | Target 3 names SE1 alone, and says why SE2 can't see it. |
| 3 | A paragraph under the story's table says the nip85 scripts stop for any run over about 64 KiB, the server's four for any one event over it, and that `brainstorm-publish-kind30382.js` runs as its own process. |
| 4 | The registry entry is at the end of the list, with a comment naming this story. |

## Verdict

**PASS WITH FIXES**

The fix is the one the story describes and it is right: the listener is in place before the write, the exit answers once in either order, and the answer, the status and the logged reason are those of any failed import. A good import is unchanged. The site list is complete and each entry is right.

Before the story is Done:

- Finding 1: SE4 publishes events larger than the pipe's buffer, so it fails without the fix every run, and the plan and the Background say what triggers the EPIPE.

Findings 2 to 4 are lines of text and a comment. They can follow.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once finding 1 is closed.
