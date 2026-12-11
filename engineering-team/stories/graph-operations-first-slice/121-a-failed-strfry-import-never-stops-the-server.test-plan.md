# Test Plan: Story 121, a strfry import that can't be written to never stops the server

**Story:** `engineering-team/stories/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.md`
**Date:** 2026-12-11

Stack-free. One suite, `test/strfry-import-never-stops-the-server.test.js`, listed in `test/registry.js` and run alone with `node`. Each case runs in a child process of its own (the suite's file again, with `--case <name>`), so a case that stops its process is a failed test and the run goes on. A child prints its result only after the handler has answered and two more turns of the event loop have passed, so an `error` that comes late still stops it before it reports.

The handler is a fresh copy of `publishEvent.js` loaded in the child, with the brain-write hook and the key store stood in for, as `test/one-writer-assistant-profile.test.js` does. Each event is signed by a throwaway key and sent with `signAs: 'client'`, so no owner gate or assistant key is involved.

## The stand-in import

`child_process.exec` is replaced, before the handler loads, by one that returns a child whose `stdin` is a real `stream.Writable`. Its write fails with an `EPIPE` error (`code: 'EPIPE'`, `errno: -32`, `syscall: 'write'`), so the stream emits `error` as a socket's does. The callback is then called as `exec` calls it when `/bin/sh` answers exit 127. Two orders: the write fails first and the exit follows a turn later, or the exit is reported first and the write fails a turn later.

## Tests

Each row says what the test holds and why it fails on staging before this story's code. A test marked **guard** passes there and names the change it stops.

| Criterion | Tests |
|---|---|
| (harness) | **SE0** (**guard**) a child that makes a `Writable` fail with `EPIPE` and has no listener stops, with `EPIPE` on its stderr and a non-zero exit. It shows the suite sees a stopped process as one. |
| AC1, AC4 | **SE1** write fails, then the exit: the child lives, the handler answered once, status 200, `{ success: false, error: 'The event could not be saved on this relay.' }`, the brain-write hook ran 0 times, and the failure line on stderr gives the reason `exit 127`. Fails on staging: the child stops with `write EPIPE`. |
| AC1, AC4 | **SE2** the exit first, then the write fails: as SE1. Fails on staging the same way. |
| AC3 | **SE3** (**guard**) the stand-in takes the event and calls back with no error: one answer, `{ success: true }`, its `event.id` the sent event's, the stand-in got exactly that event as one JSON line, the brain-write hook ran once. It stops a fix that loses or doubles the event. |
| AC2 | **SE4** the real `exec`, `PATH` an empty directory: 200 publishes of small events one after another, as a class-thread pull makes them, then 20 whose content is 70,000 characters, each answer AC1's failure, and the child is alive after the last. Fails on staging every run: an event over a pipe's 64 KiB buffer is written in parts, and the part after the shell's exit fails with EPIPE. The small ones fail on staging only on some runs. |
| AC1 | **SE5** by source: `publishEvent.js` adds an `error` listener to `child.stdin` before it writes the event. Fails on staging: there is none. |

## Mutation targets for the review

1. The `error` listener removed: SE1, SE2, SE4, SE5.
2. The listener added after the write: SE1 and SE2 still pass, since the stream emits on a later turn; SE5 fails.
3. The listener rejecting the promise with the stream's error in place of dropping it: SE1 (the reason logged is `unexpected`, not `exit 127`). SE2 can't see it: there the exit rejects first, and a second reject is ignored.
4. The event not written, or written twice: SE3.
5. `resolve()` when the callback has an error: SE1, SE2, SE4 (`success: true`), and the brain-write count.
