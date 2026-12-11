# Story 122: no write to strfry import stops its process

**Status:** Done
**Created:** 2026-12-11
**Type:** Fix

## Background

Story 121 fixed `POST /api/strfry/publish`, which wrote an event to the standard input of `strfry import` with nothing listening for an `error` on that stream. When the child had already exited (strfry not installed, as on an instance run from a checkout), the write failed with `EPIPE`, node treated the unheard `error` as an uncaught exception, and the server stopped. Story 121's review found what decides it: an event larger than a pipe's buffer (64 KiB on macOS and on Linux) is written in parts, and the part written after the shell's exit fails every time. A smaller event goes into the buffer whole and fails only when the shell has already exited, which happens on some runs and not others.

Story 121 listed seven more places with the same unguarded write and left them for this story.

| File | Function | Child | Process it runs in | Settles on a failed import by |
|---|---|---|---|---|
| `src/api/io.js` | `writeToStrfry` | `strfry import --no-verify` | the server | rejecting |
| `src/api/assistant/profileState.js` | `importToLocalRelay` | `strfry import` | the server | rejecting |
| `src/api/normalize/index.js` | `publishToStrfry` | `strfry import` | the server | rejecting |
| `src/api/normalize/helpers.js` | `publishToStrfry` | `strfry import` | the server | rejecting |
| `src/algos/nip85/publish_kind30382.js` | `importToStrfry` | `strfry import` | its own script | resolving, after it logs the error |
| `src/algos/nip85/brainstorm-publish-kind30382.js` | `importToStrfry` | `strfry import` | its own script | resolving, after it logs the error |
| `src/algos/customers/nip85/publish_kind30382.js` | `importToStrfry` | `strfry import` | its own script | resolving, after it logs the error |

The four in the server stop it for any one event over 64 KiB, and for a smaller one on some runs. The three nip85 scripts write every event of a run into one standard input, so on an instance with no strfry a run of more than about 64 KiB stops the script every time.

## User-facing description

As the owner or an agent running an instance from a checkout, I want every write to `strfry import` to fail as that one import when the import can't be written to, so that no route stops the server and no scoring run stops its script.

## Acceptance criteria

- [x] **AC1: A failed write in the server is one failed import.** For each of the four server functions, when `strfry import` stops before it reads and writing to it fails with `EPIPE`, the function rejects once, with the error it gives today for a failed import, and the process keeps running. This holds whichever comes first, the failed write or the import's exit.
- [x] **AC2: A failed write in a script is one failed import.** For each of the three nip85 `importToStrfry` functions, when the write fails the same way, the function logs the import's error and resolves `{ success: true, output: '' }`, as it does today for a failed import, and the process keeps running. This holds whichever comes first.
- [x] **AC3: No strfry on PATH.** Through the real `exec`, with no `strfry` on `PATH`, each of the four server functions given one event over 64 KiB, and each of the three scripts' functions given a run of events over 64 KiB in all, settles as AC1 or AC2 says, and the process is still running after it.
- [x] **AC4: A good import answers as today.** When the import takes the events and exits 0, each function resolves as it does now, and each event is written to the import once, as one JSON line.
- [x] **AC5: The failure is the import's exit.** A failed write is never the reason given: the import's exit is. The stream's `error` is taken and dropped, as story 121 did in `publishEvent.js`.

## Approach

Story 121's pattern, in each of the seven functions: `child.stdin.on('error', () => {})` right after `exec`, before the first write, with a two-line comment saying the exit reports the failure. `exec`'s callback runs when the child closes, whatever happened to its standard input, so each promise still settles once, from the exit. The writes, `end()`, the callbacks and what each function resolves or rejects with stay as they are.

Two test helpers stand in for `exec` with a standard input that has only `write` and `end`: `test/helpers/saveSchemaChild.js` and `test/helpers/olderRoutesChild.js`, which reach `normalize/index.js`'s `publishToStrfry`. Each gets an `on()` that does nothing, since neither ever fails a write. A real `exec` always gives a stream.

No shared helper. The seven functions differ in their command, timeout and what they settle with, and `normalize/index.js` and `normalize/helpers.js` already hold two copies of one function. Folding them into one module is a refactor this fix doesn't need.

## Out of scope

- Merging the two `publishToStrfry` copies, or the seven functions, into one.
- The nip85 scripts resolving `success: true` when the import failed.
- Installing strfry for instances run from a checkout.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/122-no-write-to-strfry-import-stops-its-process.test-plan.md`
- Tests: `test/strfry-import-writes-never-stop-a-process.test.js`
- Review: `engineering-team/reviews/graph-operations-first-slice/122-no-write-to-strfry-import-stops-its-process.md`
- Story 121: `engineering-team/stories/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.md`
