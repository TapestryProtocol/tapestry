# ADR 0130: The external CLI sends and receives files

**Status:** Proposed. The owner accepts it by merging the pull request that holds it.
**Date:** 2026-12-20
**Story:** `engineering-team/stories/graph-operations-first-slice/130-cli-sends-and-receives-files.md`
**Amends:** ADR graph-operations-foundation/0006 (Decisions 2, 4 and 6: CLI flags before the command gain file-transfer flags, and file-carrying operations stream raw bytes rather than JSON). ADR graph-operations-first-slice/0115 (Not decided here: external CLI file bodies are now implemented; FV14 updates its external-CLI assertion from the pre-support 415 refusal to a full `--file-body` upload beside `--note-file`).
**Builds on:** ADR graph-operations-foundation/0002 Decision 10 (file bodies and file results on the server and internal CLI), ADR graph-operations-foundation/0006 (the external CLI), ADR graph-operations-first-slice/0115 (`--<input>-file` input values and guarded-file rules), ADR graph-operations-first-slice/0129 (call-modifier flags before the command in `parseGlobal`).

## Context

1. **What the instance already declares.** `GET /api/tapestry/operations` exposes `body: { file: { contentTypes, maxBytes } }` on file-body writes (`lifecycle upload-backup`, `import file`) and `result: { file: { contentType } }` on file-result reads (`lifecycle download-backup`, `export file`). `src/operations/http.js` reads declared inputs for file-body writes from `req.query`, streams the body through `limitStream`, sets `Connection: close`, and sends file results with `Content-Type`, `Content-Length`, and `Content-Disposition: attachment; filename="..."`.
2. **Why the external CLI could not call them.** `clients/cli/src/instance.js`'s `send()` always serialized JSON bodies, threw on non-JSON responses, and used `fetch` with a fixed wall-clock `AbortSignal.timeout`.
3. **Namespace rules for flags.**
   - ADR graph-operations-foundation/0006 Decision 2 and ADR graph-operations-first-slice/0129 Decision 1 place all CLI-owned flags before `<group> <operation>` (parsed by `parseGlobal`), keeping everything after `<group> <operation>` strictly for the operation's declared inputs (parsed by `parseFlags`, held identical to `src/operations/cli.js` by K10).
   - `INPUT_NAME_RE` in `src/operations/declaration.js` is `/^[A-Za-z][A-Za-z0-9]*$/`. Single words without hyphens (`output`, `overwrite`, `body`) are legal operation input names.
   - ADR graph-operations-first-slice/0115 reserves `--<input>-file <path>` after `<group> <operation>` for reading one declared input's text value from a file. A flag ending in `-file` (such as `--body-file` or `--from-file`) visually mimics `--<input>-file` and would collide if placed after `<group> <operation>` on an operation declaring an input named `body` or `from`.
4. **Scale and reliability.** `lifecycle upload-backup` accepts archives up to 8 GiB + 64 MiB. A backup transfer can run longer than `TAPESTRY_TIMEOUT` (300 s) in wall-clock time while moving steadily, yet a hung socket must still time out. Partial downloads must never appear under the target path. When the instance refuses a file body before reading all of it (`upload-backup` refusing a tar member that isn't a regular file, among others), `src/operations/http.js` sends the refusal and drains up to 8 MiB and 2 seconds of the unread body before closing (ADR `graph-operations-first-slice/0131`); only a transfer cut off past that bound or dropped by a proxy/network fault can hit `EPIPE` or `ECONNRESET` before reading the answer.

## Options considered

### Flag names and placement

- **Option A — `--file-body <path|->`, `--output <path|->`, `--overwrite` before `<group> <operation>` (chosen).**
  - Placed before `<group> <operation>` in `parseGlobal`, in a dedicated frozen table `FILES` in `clients/cli/src/commands.js` beside `PAGING` (ADR 0129).
  - Never collides with any legal operation input name (`output`, `overwrite`, `body`) or with ADR 0115's `--<input>-file` suffix.
  - `--file-body` does not end in `-file`, so it cannot be confused with `--<input>-file`, and matches Tapestry's existing vocabulary (`body.file`, `hasFileBody`).
  - Leaves `parseFlags`, `resolveValues` (K10, K13), and `GLOBAL_FLAGS` (SK3, SK4) untouched.
- **Option B — `--body-file`, `--output`, `--overwrite` after `<group> <operation>`.**
  - `--body-file` ends in `-file` (confusable with `--<input>-file` and ambiguous if an operation declares an input named `body`), and `--output`/`--overwrite` are legal `INPUT_NAME_RE` names that violate ADR 0006 Decision 2's separation between CLI flags and operation inputs.

### HTTP transport

- **Option A — Dedicated module `clients/cli/src/files.js` built on Node's built-in `http`/`https` and `stream.pipeline`, exposing `sendFile` and `receiveFile` (chosen).**
  - Zero new npm dependencies (preserves `external-cli.test.js` P1).
  - True idle/silence timeout reset on every chunk sent or received.
  - True constant-memory backpressure via `stream.pipeline` (peak V8 heap ~14 MiB and peak RSS ~128–153 MiB on 200 MB transfers, flat at 400 MB).
  - Defers write-side `EPIPE`/`ECONNRESET` until `response` or `close`, so a refusal already parsed is kept. Within the instance's 8 MiB / 2-second drain bound (ADR `graph-operations-first-slice/0131`), mid-upload refusals arrive cleanly; past that bound or on a dropped connection, the error says the connection closed while sending.
  - Isolated behind two functions called by `instance.js`, so swapping the HTTP library or adding resumable uploads touches `files.js` alone.
- **Option B — Extend `fetch` in `instance.js`.**
  - `AbortSignal.timeout` is a fixed wall-clock timer rather than an idle/silence timer; streaming a Node `ReadStream` through Web Streams adds bridging overhead and frequently loses early mid-upload JSON refusals to `fetch failed` (`EPIPE`).

## Decision

1. **Flags (`commands.js` `FILES`, `flags.js` `parseGlobal`).**
   - `--file-body <path>` (or `--file-body -` for standard input) streams a file body for any operation whose listing declares `body.file`.
   - `--output <path>` (or `--output -` for standard output) streams a file answer for any operation whose listing declares `result.file`. Omitting `--output` writes raw bytes to stdout when stdout is not a terminal; writing to a terminal is refused (exit 2).
   - `--overwrite` takes no value and goes only with `--output <path>` (to a file, not `-`) to allow replacing an existing target file.
   - Giving any file-transfer flag with a CLI own command, a group listing, `--all-pages`, or an operation that does not carry that file direction is a usage error (exit 2) before touching files or calling the operation route. Calling a file-body operation without `--file-body` is a usage error (exit 2). `--help` still prints help without reading or writing files.
2. **Pre-flight checks for uploads (`main.js`).**
   - Missing files, directories, unreadable files, empty (0-byte) files or empty standard input, terminals on standard input, files exceeding `op.body.file.maxBytes`, and any file inside `TAPESTRY_HOME` or any key file (reusing ADR 0115's guard helpers from `flags.js`) are refused with exit 2 before sending an upload.
   - Regular files send exact `Content-Length` and support single-retry on 401 session expiry by reopening the file. Standard input and non-regular files peek the first non-empty chunk (detecting empty/over-cap streams before opening the HTTP request), stream chunked, and enforce `maxBytes` on the fly without buffering.
   - Declared inputs of a file-body operation travel in the query string, matching `src/operations/http.js`.
3. **Atomic downloads and output (`files.js`, `main.js`).**
   - Before calling the route, `--output <path>` checks that the parent directory exists, that `<path>` is not a directory, and that `<path>` does not exist unless `--overwrite` was given.
   - On HTTP 2xx, `receiveFile` verifies that the response `Content-Type` media type matches `op.result.file.contentType` (failing exit 3 with no file written otherwise) and sends `Accept-Encoding: identity` so proxies do not alter `Content-Length`.
   - When writing to `<path>`, a 2xx file answer must declare `Content-Length` or be sent chunked, whose end marker `res.complete` checks. An answer with neither ends at a close, and a cut-off one can't be told from a whole one, so it is refused with exit 3 before any file is created. A pipe to stdout takes such an answer as it comes.
   - When writing to `<path>`, `receiveFile` streams into a mode `0600` temporary file beside `<path>`, verifies `res.complete` and exact byte count against `Content-Length`, and places it atomically (`linkSync` + `unlinkSync` when `!overwrite` to avoid TOCTOU clobbering; `renameSync` when `overwrite`). Any drop, mismatch, or timeout destroys the stream and removes the temporary file synchronously before exiting 3, leaving `<path>` untouched.
   - When `--output <path>` succeeds, stdout prints `{ "success": true, "file": "<resolved path>", "bytes": <n>, "contentType": "<type>", "name"?: "<filename>" }`. When streaming to stdout (pipe), stdout receives only the file's raw bytes.
4. **Shared rules, sign-in and errors.**
   - `signin.js` extracts `authedWith` so file uploads and downloads share session lookup, fresh sign-in (local key, env secret, external signer, named profiles), and single 401 re-sign-in retry with JSON calls.
   - Non-2xx JSON answers (including 403 `not-allowed`, 404, 413 declared refusals, 415, and mid-upload 422 refusals within the instance's 8 MiB / 2-second drain bound, ADR 0131) return `{ status, json }` and pass through `answer()` identically to JSON calls (exit 1 for 4xx, exit 3 for 5xx). Non-JSON 413 responses (e.g. reverse-proxy limits) fail with exit 3 naming the size; 3xx redirects fail with exit 3 naming `Location` and are never followed.
   - `clients/cli/src/operations.js`'s `callOperation(ctx, op, inputs)` keeps its 3-argument JSON behavior unchanged for `clients/mcp`.
5. **Module boundary.**
   - `clients/cli/src/files.js` exports `sendFile` and `receiveFile`.
   - `clients/cli/src/instance.js` delegates `sendFile` and `receiveFile` to `files.js` and knows nothing of archive formats or operations.
   - No operation name or media type appears in `clients/cli/src/`.

## Consequences

- All four file-carrying catalog operations (`lifecycle download-backup`, `lifecycle upload-backup`, `import file`, `export file`) and any future file operation declared via `body.file` or `result.file` work through the external CLI without shelling into the instance container.
- `test/operations/input-from-a-file-agent-through-cli.test.js` FV14 is updated from asserting the pre-feature 415 refusal when calling `graph take-file` without a file body to passing `--file-body -` alongside `--note-file note.txt`, matching the internal command.
- All other existing CLI, skill, and MCP suites (`external-cli`, `help-matches-answers`, `all-pages`, `named-profiles`, `local-trust`, `mcp-server`) pass unchanged.
- `clients/cli/src/files.js` uses Node's built-in `http`/`https` directly rather than `fetch`; keeping both behind `instance.js` isolates that difference and leaves room for resumable transfers later without touching callers.
- **Stopgaps:** none. The earlier mid-upload refusal stopgap was replaced by Story 131 / ADR `graph-operations-first-slice/0131`: `src/operations/http.js` now writes the JSON refusal with `Connection: close` and drains up to **8 MiB** and **2 seconds** of any unread body before closing cleanly (cutting off the connection past either bound), and `CF11` requires exit 1 with the refusal JSON for its 4 MiB upload. The CLI keeps its closed-while-sending message (exit 3) for uploads cut off past that bound or dropped mid-transfer.
- **The silence timeout after the upload.** Once the last byte is sent, the timer waits for the answer, so `TAPESTRY_TIMEOUT` also counts the time the instance spends checking a large upload before it answers. The README says to raise it for large backups. A separate limit for the wait after the body would replace that advice, if large uploads show it is needed.
- **Firmware reinstall required?** No: no concept, rule or server file changes.
