# Test Plan: Story 122, no write to strfry import stops its process

**Story:** `engineering-team/stories/graph-operations-first-slice/122-no-write-to-strfry-import-stops-its-process.md`
**Date:** 2026-12-11

Stack-free. One suite, `test/strfry-import-writes-never-stop-a-process.test.js`, listed in `test/registry.js` and run alone with `node`. As in story 121, each case runs in a child process of its own (the suite's file again, with `--case <site> <mode>`), so a case that stops its process is a failed test and the run goes on. A child prints its result only after the function has settled and two more turns of the event loop have passed, so an `error` that comes late still stops it before it reports.

## How the functions are reached

Each of the seven functions is taken from its file's own text on every run: the top-level `function <name>(` through the first `}` at the start of a line after it. The text is compiled with `exec` as the one name in its scope and called with an event (a server function) or an array of events (a script's). None of the seven uses anything else from its module. Loading the modules isn't possible for all of them: `writeToStrfry` and `normalize/index.js`'s `publishToStrfry` aren't exported, no `importToStrfry` is, and two of the nip85 scripts run on load. Reading the text each run means a change to a file is a change to what the suite tests.

The events are plain objects shaped like kind 30382 events; nothing reads their signatures.

## The stand-in import

As story 121's: `exec` returns a child whose `stdin` is a real `stream.Writable`. In the two failing modes its first write fails with an `EPIPE` error (`code: 'EPIPE'`, `errno: -32`, `syscall: 'write'`), so the stream emits `error` as a socket's does, and the callback is called once, as `exec` calls it when `/bin/sh` answers exit 127. `write`: the write fails first and the exit follows a turn later. `exit`: the exit is reported first and the write fails a turn later. Writes after the first go to a destroyed stream, which emits nothing more. `ok`: the stand-in takes every write and calls back with no error after `end()`.

## Tests

The seven sites: `io` (`src/api/io.js` `writeToStrfry`), `profileState` (`importToLocalRelay`), `normalizeIndex` and `normalizeHelpers` (each `publishToStrfry`), `nip85`, `brainstormNip85` and `customersNip85` (each `importToStrfry`). Each row runs once per site. A test marked **guard** passes on staging and names the change it stops; every other test fails there.

"One failed import" means: the process lives and exits 0, in the `write` and `exit` modes the function settled only after the stand-in reported the exit, and

- a server function rejected, the message doesn't mention `EPIPE`, and it is the import's exit as that function words it today (`strfry import: Command failed…` for `io`, `strfry import failed: Command failed…` for both `publishToStrfry`, and the exec error itself, `code` 127, for `importToLocalRelay`);
- a script's function resolved `{ success: true, output: '' }`, and its stderr line `strfry import error: …` gives the exit's message (`Command failed…`), not the write's.

| Criterion | Test | Holds | Fails on staging because |
|---|---|---|---|
| (harness) | **SW0** (**guard**) | a child that makes a `Writable` fail with `EPIPE` and has no listener stops, with `EPIPE` on its stderr and a non-zero exit | it shows the suite sees a stopped process as one |
| (harness) | **SW1** (**guard**) | each function is found in its file once, runs its command, and compiles, and its file binds `exec` with `const { exec } = require('child_process');` at the top level | it stops a rename or a second definition from leaving a case testing nothing, and a file whose `exec` is something else (such as `execFile`) from passing on the suite's `exec` |
| AC1, AC2, AC3, AC5 | **`<site> real`** | the real `exec` with `PATH` an empty directory; a server function given one event of 70,000 characters, a script's given 100 events of 1,000 characters: one failed import | the write past the pipe's 64 KiB buffer fails with `EPIPE` after the shell's exit, every run (5 runs of 5 on staging, all seven sites) |
| AC1, AC2, AC5 | **`<site> write`** | stand-in, the write fails then the exit: one failed import | the child stops with `write EPIPE` |
| AC1, AC2, AC5 | **`<site> exit`** | stand-in, the exit then the write fails: one failed import | the same |
| AC4 | **`<site> ok`** (**guard**) | stand-in, a good import: settled only after the stand-in called back, resolved as today (`''` for `io`, `undefined` for the other three server functions, `{ success: true, output: '' }` for the scripts), ran the site's command, and wrote each event once, in order, as one JSON line each with a newline after the last (one event for a server function, three for a script's) | it stops a fix that loses, doubles or reorders an event, or changes what a good import resolves |
| AC1, AC2 | **`<site> source`** | by source: the function adds an `error` listener to `child.stdin` before its first write | there is none |

Seven sites, five tests each, and the two harness guards: 37 tests. On staging 28 fail and 9 pass.

## Mutation targets for the review

1. A site's listener removed: that site's `real`, `write`, `exit` and `source`.
2. A site's listener added after the write, or after `end()`: that site's `source` only, since the stream emits `error` on a later turn.
3. A server function's listener rejecting with the stream's error in place of dropping it: that site's `write` (the reason is `EPIPE`). `exit` can't see it: there the exit rejects first, and a second reject is ignored. In `real` which comes first varies.
4. A script's listener logging or resolving with the stream's error: `write` (the logged error is the write's, the value isn't `{ success: true, output: '' }`, or the function settled before the exit was reported). A script goes on to `process.exit` after its import, so settling before the exit could lose the import's error.
5. An event not written, written twice, or the run written out of order: `ok`.
6. A server function resolving when the callback has an error: `real`, `write`, `exit`.
7. `functionText` taking the wrong text (a second definition, a nested function's brace): SW1.
8. A file binding `exec` to something other than `child_process.exec`: SW1.

Each `real` case makes an empty folder for `PATH` and removes it once the function has settled.
