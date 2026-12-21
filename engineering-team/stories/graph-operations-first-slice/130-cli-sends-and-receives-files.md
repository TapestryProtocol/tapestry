# Story 130: the external CLI sends and receives files

**Status:** In Progress
**Created:** 2026-12-20
**Type:** Feature

## Background

Four operations in the catalog carry a whole file rather than JSON: `lifecycle download-backup` and `export file` declare `result: { file: { contentType } }`, and `lifecycle upload-backup` and `import file` declare `body: { file: { contentTypes, maxBytes } }`. The server routes (`src/operations/http.js`) and the internal command inside the container (`src/operations/cli.js`) already stream those files.

Until now, the external CLI (`clients/cli`) only posted JSON bodies and accepted only a JSON object back (`clients/cli/src/instance.js`). Running backup downloads, backup uploads or file imports from outside the container required shelling into the container.

This story adds streaming file upload and file download to the external CLI, driven strictly by the instance's operation listing (`GET /api/tapestry/operations`) with no operation names hardcoded in client code.

## User-facing description

As an instance owner or admin using the external `tapestry` CLI, I want to stream file bodies into file-accepting operations and stream file results to a file or pipe, so that backups and file exports/imports work over HTTPS without a shell inside the container.

## Acceptance criteria

- [x] AC1. File body upload. When a listed operation declares `body.file`, `tapestry --file-body <path> <group> <operation> [inputs]` streams the file from `<path>` (and `--file-body -` streams from standard input) with the operation's declared content type, passing declared inputs in the query string.
- [x] AC2. File result download. When a listed operation declares `result.file`, `tapestry --output <path> <group> <operation> [inputs]` streams the answer into a temporary file (mode `0600`) beside `<path>`, checks the byte count against the declared `Content-Length`, and places it at `<path>` atomically. An answer with neither `Content-Length` nor chunked encoding is refused (exit 3) and nothing is saved. Without `--output` (or with `--output -`), it streams raw bytes to stdout when stdout is not a terminal, and refuses a terminal (exit 2).
- [x] AC3. Never overwrite unless asked. Existing target files are refused before calling the operation (exit 2) unless `--overwrite` is given with `--output <path>`. A failed or interrupted transfer, or one stopped by SIGINT or SIGTERM, removes its temporary file and leaves any existing target file untouched.
- [x] AC4. Constant-memory streaming and silence timeout. Uploads and downloads stream without holding whole files in memory (verified with 200 MB transfers both ways under capped RSS/heap/ArrayBuffers). `TAPESTRY_TIMEOUT` measures silence (idle time with no bytes moving), so long active transfers succeed while stalled transfers fail promptly.
- [x] AC5. Shared CLI rules and failures. Both sign-in paths (local key and external signer), named profiles, 401 session retry, no-redirect policy, guarded-file checks, readable owner-only refusals for admins, exit codes, and JSON refusals match JSON calls. A mid-upload refusal within the instance's 8 MiB / 2-second drain bound (Story 131, ADR 0131) prints its JSON refusal with exit 1; when a transfer is cut off past that bound or dropped mid-upload before an answer arrives, the CLI exits 3 and says the connection closed while the file was being sent and that the instance probably refused it. Missing, empty, unreadable, directory or over-cap inputs fail with exit 2; connection drops, a file that changes size while it is sent, and wrong `Content-Type` responses fail with exit 3.
- [x] AC6. Generic and modular. No operation name or archive format is hardcoded in `clients/cli/src/`. Transfer transport sits in `clients/cli/src/files.js` behind `sendFile` and `receiveFile`, called by `clients/cli/src/instance.js`.
- [x] AC7. Server, `identity.js`, `clients/mcp`, and `parseFlags`/`resolveValues` stay unchanged. Docs (`clients/cli/README.md`, `clients/cli/skill/SKILL.md`, `docs/STACK.md`) are updated.

## Concepts touched

None. No concept, schema or firmware file changes.

## Out of scope

- Resumable or multi-part transfers (isolated to `clients/cli/src/files.js` if needed later).
- Changes to `src/operations/`, `clients/cli/src/identity.js`, or `clients/mcp/`.
- The instance draining up to 8 MiB and 2 seconds of a refused file body before closing (handled in Story 131 / ADR 0131 in `src/operations/http.js`).

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0130-cli-sends-and-receives-files.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/130-cli-sends-and-receives-files.test-plan.md`
