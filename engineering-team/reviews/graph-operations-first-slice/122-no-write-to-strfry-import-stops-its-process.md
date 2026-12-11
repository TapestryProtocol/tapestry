# Review: Story 122, no write to strfry import stops its process

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff origin/staging...22024cbaf` (the story's two commits: `bb250f987`, the story, plan, suite and registry entry, then `22024cbaf`, the code).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/strfry-import-writes-never-stop-a-process.test.js`: 37 passed, 0 failed, in under three seconds.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports L1: this review is PASS WITH FIXES and the story's status is still In progress. The status is left for whoever closes the story.
- [x] The suite fails without the fix. With the seven files put back as they are on staging (`git show origin/staging:<file>`), 28 tests failed and 9 passed in 8 runs of 8, the same 28 each time. The 9 that passed are the guards SW0, SW1 and the seven `ok` cases. All seven `real` cases failed in every run, each with `Error: write EPIPE` and exit 1, as the plan says.
- [x] The reviewer read the whole diff, the story, its test plan, the suite, each of the seven functions with its module's imports, story 121, its plan, suite and review, `AGENTS.md`, and the reviewer role and review workflow under `engineering-team/`.
- [x] 62 mutations, each applied to the worktree, run, and put back with `git checkout`, plus 12 repeat runs of four of them. Section Mutations lists them. `git status --short` shows only this file.
- [x] Probes outside the suite: a script in a scratch folder that takes each function from its file the way the suite does and calls it through the real `exec`, once with a stand-in `strfry` on `PATH` that reads its input to a file and exits 0, and once with one that exits 1 without reading. Server functions got one event of 200,000 characters, the scripts' functions a run of 300 events of 1,000 characters.
- [x] No run left `~/.tapestry/lmdb` behind.
- Machine: macOS, Node 24.22.3, no `strfry` on `PATH`.

## Spec adherence

- [x] **The fix.** Each of the seven functions adds `child.stdin.on('error', () => {})` in the same turn as `exec` and before its first write, so an `error` from stdin finds the listener whichever comes first. `exec` calls back from the child's `close`, which waits for the exit and for stdout and stderr, not stdin, and runs once. So each promise settles once, from the exit. The success path is as it was: the listener takes `error` only. The probe's stand-in strfry that reads got every event in order, one JSON line each, and each function resolved as before (`''`, `undefined` three times, `{ success: true, output: '' }` three times). The one that exits 1 without reading got a rejection worded as today from each server function and `{ success: true, output: '' }` from each script's, and the process lived.
- [x] **AC1, AC2.** The `write` and `exit` cases hold one failed import at all seven sites, in both orders. M1 to M7, M10 to M13, M15, M16, M18 to M20, M28, M30, M31, M34, M41 and M45 are killed. AC2's part that the function logs the import's error and then resolves is held for the log and the value, but not for the order: finding 1.
- [x] **AC3.** Each `real` case fails without the fix in every run and passes with it. T12 and T13 show why the sizes were chosen: with events under 64 KiB and the listener removed, the `real` case passed in 4 runs of 4.
- [x] **AC4.** The seven `ok` cases hold the value, the command, and each event written once, in order, as one JSON line. M22 to M27, M29, M32, M33 and M43 are killed.
- [ ] **AC5.** Held for the four server functions: the reason given is the exit's (M10 to M12 killed). For the three scripts, a listener that resolves from the write passes every test: finding 1.
- [x] **Taking each function from its file's text.** The approach is sound for these seven. Each one uses its argument, `exec`, `Promise`, `JSON` and `console`, nothing else from its module, so compiling it with `exec` as the one name in scope runs the code the module runs. None of the seven files is in strict mode, and code from `new Function` isn't either, so the mode matches. A wrong text fails loudly: a second top-level definition (M35), a rename (M36) or a cut taken too far (T14) fails SW1, and a function that starts using a module name fails every case with a `ReferenceError` (M38). One change it can't see: the module binding `exec` to something other than `child_process`'s `exec`. Finding 2.
- [x] **The other sites.** The seven are all. Under `src/`, every write to a child's standard input now has an `error` listener: the seven, `publishEvent.js` from story 121, and the four story 121 named as already listening (`trustedList/index.js`, `export/_send.js`, `lifecycle/_system.js`, `cypher-shell.js`). Outside `src/`, the one such write is `clients/cli/src/identity.js`, which listens. Five files call `spawn` with fewer `error` listeners than calls; two spawn `node`, the binary already running, and the other three are wrappers whose callers listen (`start-child.js`, by its own contract) or pass the child to `strfryScanStrict.js`, which listens. None belongs in this story.
- [x] **Callers.** `writeToStrfry` is called by an import in `io.js`; `importToLocalRelay` by five assistant publishers; the two `publishToStrfry` by normalize's routes and `myAssistantDisposition.js`. All run in the server, as the story's table says.
- [x] **Hard rules.** No person's name, no task id and no machine path is in the added lines or in the two commit messages.

## Findings

### Blocking

None. The fix is one line at each site, it is right in both orders, and nothing on the success path changed.

### Non-blocking

1. **Medium. No test holds that a script's import settles from the exit.** `test/strfry-import-writes-never-stop-a-process.test.js:157` to `:167`, and the plan's "One failed import" list. M14, a listener in `brainstorm-publish-kind30382.js` that resolves `{ success: true, output: '' }` from the stream's `error`, passes all 37 tests. In `write` mode the promise resolves from the failed write, the exit's log line comes a turn later, and the report waits 50 ms, so the line is on stderr by the time the parent reads it. In the scripts that matters: `main()` goes from `await importToStrfry(...)` to `driver.close()` and `process.exit`, and the import's error can be lost. The `settled === 1` check can't fail either, since a promise settles at most once. Fix, tests only: the stand-in sets `seen.calledBack = true` when it calls the callback; `runCase` records `seen.calledBack` right after the `await` settles; `assertOneFailure` asserts it in `write` and `exit` modes for every site. Then the plan says "settled after the import's exit" in place of "settled once".

2. **Low. The suite takes the module's `exec` on trust.** `test/strfry-import-writes-never-stop-a-process.test.js:226`, SW1. M37, `profileState.js` importing `execFile` as `exec`, passes every test, though the server would then run a binary named `strfry import`. Fix: SW1 asserts each file holds `const { exec } = require('child_process');` at the top level, with the file named in the message.

3. **Low. Each `real` case leaves a temporary folder.** `test/strfry-import-writes-never-stop-a-process.test.js:147`. `mkdtempSync` makes one empty folder per `real` case, 7 a run, and nothing removes it. Story 121's suite does the same: 103 of its `se4-no-strfry-` folders were in the temp folder here. The reviewer removed the ones its own runs made. Fix: the child removes the folder after the function settles, before it reports (`fs.rmdirSync`), or the parent makes one folder for the run and passes it in.

4. **Low. The story's Approach says a one-line comment.** Story, Approach. Each site has a comment of two lines. Fix: "with a short comment", or "a two-line comment".

### Left

1. **The `source` test reads text order.** It fails a correct listener written with double quotes (M40) or `once` (M17), and passes a listener placed inside the callback (M19, which sits before the write in the text) or a commented-out one (M39). The behaviour tests kill M19 and M39, so nothing slips through; the false alarms cost only a maintainer's minute. Matching `['"]error['"]` and skipping comment lines would remove two of them.
2. **M21, a process-wide `uncaughtException` handler in place of the listener, is caught by `source` alone.** The same holds in story 121 (P11). It would hide every other uncaught error, and `source` is the test that stops it.
3. **M42 and M44 survive.** M42 drops a script's `strfry import stderr:` line; M44 drops `normalize/helpers.js`'s 10-second timeout. No test holds either, and the story touches neither.
4. **M38 and M40 are killed, though neither changes behaviour.** M38 moves `io.js`'s timeout into a module constant; every `io` case then fails with a `ReferenceError`. That is the cost of compiling from text, and it fails loudly. The suite's header says so.
5. **Mutation target 3 says the `real` case may or may not see a listener that rejects.** Here it did in 4 runs of 4 (M10), with `write`. Nothing to change.
6. **The stand-in's exit-first order calls back from inside `write()`.** Real `exec` never does. T16, the callback a turn later and the EPIPE a turn after that, still kills M1 in all four of `io`'s non-guard tests, so the order holds either way.

## Mutations

Ids: M in the seven source files, T in the suite's assertions and harness (each with the source mutant it is meant to catch, or on the build). Each ran against `node test/strfry-import-writes-never-stop-a-process.test.js`. Test names are shortened to the site and case.

62 mutations. Of the 45 M runs, 41 were killed; of the survivors M14 and M37 are findings 1 and 2, and M42 and M44 change nothing the story asks for. Two of the killed, M38 and M40, change no behaviour (Left 1 and 4). Of the 17 T runs, 12 were killed; each of the five survivors shows the dropped check is the only test that catches its paired mutant. In all, 53 of 62 were killed. M10, M19, T12 and T13 were run three more times each, with the same result every time.

| Id | The change | Result | Tests that failed |
|---|---|---|---|
| M1 | `io`: the listener removed | killed | io real, write, exit, source |
| M2 | `profileState`: the listener removed | killed | profileState real, write, exit, source |
| M3 | `normalizeIndex`: the listener removed | killed | normalizeIndex real, write, exit, source |
| M4 | `normalizeHelpers`: the listener removed | killed | normalizeHelpers real, write, exit, source |
| M5 | `nip85`: the listener removed | killed | nip85 real, write, exit, source |
| M6 | `brainstormNip85`: the listener removed | killed | brainstormNip85 real, write, exit, source |
| M7 | `customersNip85`: the listener removed | killed | customersNip85 real, write, exit, source |
| M8 | `io`: the listener after the write | killed | io source |
| M9 | `nip85`: the listener after `end()` | killed | nip85 source |
| M10 | `io`: the listener rejects with the stream's error | killed | io real, write |
| M11 | `normalizeHelpers`: the listener rejects, worded as a failed import | killed | normalizeHelpers real, write |
| M12 | `profileState`: the listener rejects with the stream's error | killed | profileState real, write |
| M13 | `nip85`: the listener logs the stream's error as the import error | killed | nip85 real, write |
| M14 | `brainstormNip85`: the listener resolves `{ success: true, output: '' }` | survived | finding 1 |
| M15 | `customersNip85`: the listener resolves `{ success: false }` | killed | customersNip85 real, write |
| M16 | `io`: the listener on the child, not its stdin | killed | io real, write, exit, source |
| M17 | `io`: `once` in place of `on` | killed | io source |
| M18 | `io`: listens for `close`, not `error` | killed | io real, write, exit, source |
| M19 | `io`: the listener added inside `exec`'s callback | killed | io real, write |
| M20 | `io`: the write in a try/catch, no listener | killed | io real, write, exit, source |
| M21 | `io`: `process.once('uncaughtException')` in place of the listener | killed | io source |
| M22 | `io`: the event not written | killed | io write, exit, ok |
| M23 | `io`: the event written twice | killed | io ok |
| M24 | `io`: no newline after the event | killed | io ok |
| M25 | `nip85`: the run written in reverse | killed | nip85 ok |
| M26 | `nip85`: the run's last event not written | killed | nip85 ok |
| M27 | `customersNip85`: `end()` not called | killed | customersNip85 ok |
| M28 | `io`: resolves when the callback has an error | killed | io real, write, exit |
| M29 | `normalizeIndex`: rejects a good import | killed | normalizeIndex ok |
| M30 | `profileState`: rejects with a new Error, not `exec`'s | killed | profileState real, write, exit |
| M31 | `normalizeIndex`: the reason reworded | killed | normalizeIndex real, write, exit |
| M32 | `io`: the command `strfry import`, `--no-verify` dropped | killed | SW1, io ok |
| M33 | `nip85`: resolves `output: 'x'` | killed | nip85 real, write, exit, ok |
| M34 | `nip85`: the import's error not logged | killed | nip85 real, write, exit |
| M35 | `normalizeHelpers`: a second top-level `publishToStrfry` | killed | SW1, normalizeHelpers real, write, exit, ok, source |
| M36 | `io`: `writeToStrfry` renamed | killed | SW1, io real, write, exit, ok, source |
| M37 | `profileState`: `exec` bound to `child_process.execFile` | survived | finding 2 |
| M38 | `io`: the timeout from a module constant, same value | killed | io real, write, exit, ok (Left 4) |
| M39 | `nip85`: the listener commented out | killed | nip85 real, write, exit |
| M40 | `io`: the listener with double quotes, same behaviour | killed | io source (Left 1) |
| M41 | `normalizeIndex`: the listener throws the error | killed | normalizeIndex real, write, exit |
| M42 | `customersNip85`: the stderr line dropped | survived | Left 3 |
| M43 | `profileState`: a good import resolves `'x'` | killed | profileState ok |
| M44 | `normalizeHelpers`: the import's timeout dropped | survived | Left 3 |
| M45 | `brainstormNip85`: the import's error logged to stdout | killed | brainstormNip85 real, write, exit |
| T1 | the no-EPIPE reason check dropped, with M10 | killed | io real, write |
| T2 | the no-EPIPE and reason-pattern checks dropped, with M10 | survived | sole guard of AC5 for `io` |
| T3 | the logged-line check dropped, with M13 | survived | sole guard |
| T4 | `source`'s order check dropped, with M8 | survived | sole guard |
| T5 | `ok`'s line-by-id check dropped, with M23 | survived | sole guard |
| T6 | `ok`'s command check dropped, with M32 | killed | SW1 |
| T7 | `settle()` takes no time, with M1 | killed | io real, write, exit, source |
| T8 | `settle()` takes no time and no exit-status check, with M1 | killed | io real, write, source (exit passed) |
| T9 | stand-in write-first: no EPIPE, with M1 | killed | io real, exit, source |
| T10 | stand-in exit-first: no EPIPE, with M1 | killed | io real, write, source |
| T11 | SW0's Writable given a listener, on the build | killed | SW0 |
| T12 | server `real` events of 1,000 characters, with M1 (4 runs) | killed | io write, exit, source; io real passed 4 of 4 |
| T13 | script `real` runs of 3 events of 1,000 characters, with M5 (4 runs) | killed | nip85 write, exit, source; nip85 real passed 4 of 4 |
| T14 | `functionText` runs to the second closing brace, on the build | killed | SW1 and every real, write, exit and ok case (29) |
| T15 | SW1's command check dropped, with M32 | killed | io ok |
| T16 | stand-in exit-first: callback a turn later, EPIPE a turn after, with M1 | killed | io real, write, exit, source |
| T17 | the code-127 check dropped, with M30 | survived | sole guard |

T8 shows `settle()` and the exit-status check each hold the `exit` case when the other is gone, as in story 121.

## Verdict

**PASS WITH FIXES**

The fix is the one the story describes and it is right at all seven sites: the listener is in place before the first write, the exit settles each promise once in either order, and each function answers a failed import as it does today. A good import is unchanged. The site list is complete.

Before the story is Done:

- Finding 1: the suite holds that a script's import settles after the import's exit, so M14 is killed.

Findings 2 to 4 are a line of test, a cleanup and a word. They can follow.

## On PASS

- [ ] Story `**Status:**` flipped to `Done`, once finding 1 is closed.
