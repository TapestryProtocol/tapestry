# Story 121: a strfry import that can't be written to never stops the server

**Status:** Done
**Created:** 2026-12-11
**Type:** Fix

## Background

`POST /api/strfry/publish` (`src/api/strfry/commands/publishEvent.js`) puts each event into the instance's own relay with `exec('strfry import')`, then writes the event to the child's standard input. Nothing listens for an `error` on that stream.

On an instance run from a checkout (`node scripts/run-from-checkout.js up`) strfry isn't installed, so `/bin/sh` answers "strfry: command not found" and exits at once. When it has exited before the event is written, the write fails with `EPIPE`. The stream emits `error` with no listener, node treats it as an uncaught exception, and the whole server stops.

Seen on 2026-12-10, on an instance run from a checkout with local trust off, during a class-thread pull (`POST /api/concept/<handle>/pull-community-class-thread`). The pull calls the publish route once for each letter it walks. Twenty-three publishes failed as they should, each answered "The event could not be saved on this relay."; the twenty-fourth stopped the server with `Error: write EPIPE` thrown from `publishEvent.js:116`. Whether the write fails depends on the event's size. An event larger than a pipe's buffer (64 KiB on macOS and on Linux) is written in parts, and the part written after the shell's exit fails every time. A smaller one goes into the buffer whole and fails only when the shell has already exited, which happens on some runs and not others. Container builds have strfry, and haven't been seen to hit it.

## User-facing description

As the owner or an agent running an instance from a checkout, I want a publish that can't reach strfry to fail as one request, so that pulling a class thread twice, or any run of publishes, never stops the server.

## Acceptance criteria

- [x] **AC1: A failed write is one failed answer.** When `strfry import` stops before it reads the event and writing to it fails with `EPIPE`, `POST /api/strfry/publish` answers once, status 200, `{ success: false, error: 'The event could not be saved on this relay.' }`, the answer every other failed import gives. The brain-write hook isn't run. The process keeps running. This holds whichever comes first, the failed write or the import's exit.
- [x] **AC2: A run of publishes with no strfry.** With no `strfry` on `PATH`, 200 publishes of small events in a row, then 20 of events over 64 KiB, through the real `exec`, each answer AC1's failure, and the process is still running after the last one.
- [x] **AC3: A good import answers as today.** When the import takes the event and exits 0, the route answers `{ success: true, event }` and runs the brain-write hook once, as it does now.
- [x] **AC4: The failure is the import's exit.** A failed write is never the reason given: the import's exit is. The stream's `error` is taken and dropped, as `src/lib/cypher-shell.js` and `src/operations/catalog/export/_send.js` already do for their children, since the exit code says why the child stopped reading.

## Approach

`child.stdin` gets an `error` listener that drops the error, before the event is written; the write and `end()` stay as they are. `exec`'s callback runs when the child closes, whatever happened to its standard input, so the promise still settles once, from the exit. No new seam or module.

`execFile` with an `input` option doesn't exist for the async forms; `execFileSync` would block the event loop for up to ten seconds a publish. Rejecting on the stream's `error` would answer the same body but log the reason `unexpected` in place of the exit's (`exit 127` when the shell can't find strfry).

## Other places that write to a child's standard input with no `error` listener

Checked under `src/` on 2026-12-11. Each can stop its process the same way when the child exits before the write. They are out of scope here; a follow-up story can move them to the same pattern.

| File | Child | Process it runs in |
|---|---|---|
| `src/api/io.js` `writeToStrfry` | `strfry import --no-verify` | the server |
| `src/api/assistant/profileState.js` `importToLocalRelay` | `strfry import` | the server |
| `src/api/normalize/index.js` `publishToStrfry` | `strfry import` | the server |
| `src/api/normalize/helpers.js` `publishToStrfry` | `strfry import` | the server |
| `src/algos/nip85/publish_kind30382.js` | `strfry import` | its own script |
| `src/algos/nip85/brainstorm-publish-kind30382.js` | `strfry import` | its own script |
| `src/algos/customers/nip85/publish_kind30382.js` | `strfry import` | its own script |

The three nip85 scripts write every event of a run into one standard input, so on an instance with no strfry a run of more than about 64 KiB stops the script every time. The four in the server stop it for any one event over that size, and for a smaller one on some runs. `brainstorm-publish-kind30382.js` is started by a server route, but as a process of its own.

Already listening: `src/api/trustedList/index.js`, `src/operations/catalog/export/_send.js`, `src/operations/catalog/lifecycle/_system.js`, `src/lib/cypher-shell.js`.

## Out of scope

- The seven places listed above.
- Installing strfry for instances run from a checkout, or answering a publish there differently.
- What the class-thread pull does with a failed publish.

## Linked artifacts
- Test plan: `engineering-team/stories/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.test-plan.md`
- Tests: `test/strfry-import-never-stops-the-server.test.js`
- Review: `engineering-team/reviews/graph-operations-first-slice/121-a-failed-strfry-import-never-stops-the-server.md`
