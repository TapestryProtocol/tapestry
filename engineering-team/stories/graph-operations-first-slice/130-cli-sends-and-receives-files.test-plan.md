# Test Plan: Story 130 — the external CLI sends and receives files

**Story:** `engineering-team/stories/graph-operations-first-slice/130-cli-sends-and-receives-files.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0130-cli-sends-and-receives-files.md`
**Date:** 2026-12-21

## Coverage map

`test/operations/cli-files-agent-through-cli.test.js` is a suite of its own under `test/operations/` (the gate finds it without a registry line). It runs the CLI as a child process against two loopback servers. The first is `test/helpers/externalCliServer.js` over a fixture catalog, with the real sign-in and `registerOperationRoutes`: the four file operations of the catalog, and fixture operations under `graph` for streaming, trickling, stalling and refusing mid-upload. The second is a raw `http.createServer` for faults Express doesn't produce: drops halfway, a close-delimited answer, a wrong `Content-Type` on HTTP 200, a proxy's HTML 413, redirects to a trap server, a stall after headers, and an upload that answers once it holds the whole declared body and reports how it ended. CF18 changes its file through a preload right after the CLI's first read of it, so the change lands part-way through the send on any machine (story `test-suite-hermeticity` #9; until then the fault server grew the file when the first chunk arrived, which let the CLI's check lose the race).

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | `CF1: upload from a file streams with declared Content-Type, Content-Length, and query inputs (upload-backup and import file)` | `test/operations/cli-files-agent-through-cli.test.js` | integration |
| AC1 | `CF2: upload from standard input (--file-body -) streams chunked; refuses a terminal with exit 2` | same | integration |
| AC2 | `CF3: download to a file writes via temp file beside target, checks bytes, renames atomically (mode 0600), and prints JSON summary` | same | integration |
| AC2 | `CF4: download to a pipe writes raw bytes alone to stdout (omitted or --output -); refuses a terminal with exit 2` | same | integration |
| AC2, AC5 | `CF9: connection dropping halfway on download (Content-Length, chunked, --overwrite, pipe) or upload exits 3 and leaves no half file; a saved answer with no length and no chunking is refused` | same | integration |
| AC3 | `CF8: existing target file is never overwritten unless --overwrite is given; a folder target is always refused` | same | integration |
| AC3 | `CF19: a download stopped by SIGINT or SIGTERM leaves neither the target nor its temporary file` | same | integration |
| AC4 | `CF13: TAPESTRY_TIMEOUT measures silence: stalled transfers fail and clean up, while active transfers longer than TAPESTRY_TIMEOUT succeed` | same | integration |
| AC4 | `CF16: 200 MB upload and 200 MB download stream in constant memory (RSS < 185 MiB, heap < 50 MiB, ArrayBuffers < 110 MiB) with exact SHA-256` | same | integration |
| AC5 | `CF5: both sign-in paths (key file / env secret, and external signer), named profiles, and expired-session 401 retry work for upload and download` | same | integration |
| AC5 | `CF6: an admin calling owner-only file operations gets a readable refusal (omitted from list, or direct 403)` | same | integration |
| AC5 | `CF7: missing file, folder, unreadable file, empty file/stdin, and over-cap file/stdin each fail exit 2 without sending a bad upload` | same | integration |
| AC5 | `CF10: wrong Content-Type on download exits 3 with no file written; 415 JSON on upload exits 1; 413 HTML proxy exits 3` | same | integration |
| AC5 | `CF11: JSON refusal on download (404/413) exits 1 with the instance JSON; mid-upload (422 while streaming 4 MiB) exits 1 with the refusal JSON` | same | integration |
| AC5 | `CF12: 302 redirects on download and upload are refused with exit 3, naming target, and nothing reaches the trap` | same | integration |
| AC5 | `CF14: --file-body never sends files in TAPESTRY_HOME or any key file (direct, symlink, hard link, or redirected stdin)` | same | integration |
| AC5 | `CF15: flag validation rejects wrong operations, missing --file-body, CLI own commands, duplicates, and --all-pages; --help touches nothing` | same | integration |
| AC5 | `CF18: a file that grows while it is sent fails exit 3 naming the change, as one that shrinks does` | same | integration |
| AC6 | `CF17: generic design (no operation names in CLI code), modular files.js behind sendFile/receiveFile, and updated docs` | same | unit |
| AC7 | `FV14` (changed: a file body beside `--note-file`, where it asserted the 415 this story replaces) | `test/operations/input-from-a-file-agent-through-cli.test.js` | integration |
| AC7 | `HM18`, `HM23` (unchanged): the skill's pinned headings and jobs table still hold with the file paragraph added | `test/operations/help-matches-answers.test.js` | unit |
| AC7 | the other external CLI suites, unchanged: `external-cli`, `all-pages-agent-through-cli`, `named-profiles-agent-through-cli`, `local-trust-agent-through-cli`, `cli-config-lock`, `mcp-server` | `test/` and `test/operations/` | integration |

## Edge cases

- [x] A mid-upload refusal within the instance's 8 MiB / 2-second drain bound (Story 131 / ADR 0131) must deliver exit 1 with the instance's JSON refusal (`CF11`). `CF9`'s upload drop continues to test the closed-while-sending message (exit 3) naming `tapestry <group> <operation> --help` for transfers cut off past the bound or dropped mid-transfer.
- [x] A chunked answer with no length is still saved (CF9, `ok-chunked`); only a close-delimited one is refused.
- [x] A file that shrinks while it is sent fails exit 3 (the counter's end check); one that grows fails as soon as more bytes are read than it held (CF18). Since story `test-suite-hermeticity` #9 the last checked bytes wait until the file's end is read, so in either case the instance never holds the whole body, which CF18 now checks.
- [x] A stopped download exits by the signal it was given, so a shell sees SIGINT or SIGTERM (CF19).
- [ ] A path swapped for another file between the checks and the send is refused by comparing device and inode at each open. Traced, not tested: the swap needs a second actor racing the CLI.
- [ ] A full disk during a download. Traced: the write stream's error reaches the `pipeline` callback, which removes the temporary file.
- [ ] A slow answer after a large upload. The silence timeout counts it; the README says to raise `TAPESTRY_TIMEOUT` for large backups. Needs a real instance.

## Test infrastructure

- Test framework: each suite is `node <suite>`, run by the gate engine; a result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. The suite is stack-free: loopback servers on ports the OS picks.
- Firmware state: none.
- Fixtures: the fixture catalog built in the suite's `buildCatalog`, and the fault server's modes in `startFaultServer`.

## How to run

```
node test/operations/cli-files-agent-through-cli.test.js
```

## Verification

The CF tests fail on the code before the story: the CLI read `--file-body` and `--output` as unknown words and refused any answer that wasn't JSON. CF18, CF19 and CF9's no-length case were added before their fixes and failed until each fix landed.
