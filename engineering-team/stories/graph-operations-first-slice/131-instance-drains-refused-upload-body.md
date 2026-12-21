# Story 131: the instance drains a refused upload body before closing

**Status:** In Progress
**Created:** 2026-12-21
**Type:** Bug fix

## Background

The external CLI streams file bodies to file-accepting operations such as `lifecycle upload-backup` and `import file` (Story 130, ADR `graph-operations-first-slice/0130`). When `src/operations/http.js` refused a file-body upload before reading the whole body — for example `lifecycle upload-backup` refusing a non-backup tar partway through, file-body `wrong-content-type` (415), `too-large` (413), `missing-input` (400), or a mid-stream error (500) — it wrote the JSON answer with `Connection: close` and closed the socket immediately while bytes were still arriving. By contrast, `gate` (401/403) and non-file-body POST `wrong-content-type` (415) ran without `Connection: close`, sending keep-alive responses and leaving Node's HTTP server to read the rest of the incoming body without a byte bound until its timeouts.

Closing a TCP socket with unread bytes in the receive buffer triggers a TCP reset (`RST`), which can discard the refusal response before the sender reads it. On loopback, the CLI lost roughly one refusal in four to `EPIPE` or `ECONNRESET`, exiting 3 with a connection-closed message instead of printing the refusal JSON and exiting 1. Story 130 recorded this as a stopgap and deferred the server-side fix to its own story. Routing both groups through one shared bounded drain helper fixes the early-close resets on file-body refusals and puts the `gate` (401/403) and non-file-body POST 415 paths under the same 8 MiB / 2-second bound while closing the connection cleanly.

## User-facing description

As an instance owner or admin uploading a file through the CLI or any HTTP client, I want the instance's JSON refusal to arrive reliably instead of being lost to a connection reset, while keeping the instance safe from senders that never stop writing or never close.

## Acceptance criteria

- [x] AC1. Shared bounded drain helper. Every path in `src/operations/http.js` that sends a JSON answer while the request body has not been fully read — access `gate` (401/403), file-body `wrong-content-type` (415), file-body declared `too-large` (413), non-file-body POST `wrong-content-type` (415), `callOperation` refusals and errors (including `missing-input`, mid-stream refusals, chunked `too-large`, and 500 `failed`), and the handler `catch` 500 — shares one helper that writes the JSON answer with `Connection: close`, then reads and discards remaining request bytes up to **8 MiB** (`REFUSED_BODY_DRAIN_BYTES`) and **2 seconds** (`REFUSED_BODY_DRAIN_MS`) before closing cleanly.
- [x] AC2. Reliable delivery within the bound. Sending a refused body larger than the byte bound (12 MiB) at least 200 times in a row through the CLI sender delivers the JSON refusal every time without any socket exceeding the 8 MiB drain bound. `CF11` in `test/operations/cli-files-agent-through-cli.test.js` requires exit 1 with the refusal JSON for its 4 MiB mid-upload refusal.
- [x] AC3. Bounded against abuse. A sender that keeps writing past 8 MiB without stopping, or a sender that stalls without finishing or closing for 2 seconds, is cut off immediately at the bound so connections cannot be held open. A `declaredOnly` 413 (headers declaring an oversized `Content-Length` with no body sent) answers immediately without waiting for the 2-second time bound once the peer closes.
- [x] AC4. Past-the-bound fallback stays intact. The external CLI keeps its connection-closed message (exit 3) for uploads cut off past the bound or dropped mid-transfer (`CF9`).
- [x] AC5. Records and docs updated. `clients/cli/README.md`, `clients/cli/src/files.js`, ADR 0130 (Amendment 1), Story 130, and Story 130's test plan no longer call mid-upload refusal handling a stopgap and state the instance's 8 MiB / 2-second bound.

## Concepts touched

None. No concept, schema, or firmware file changes.

## Out of scope

- Changing `src/middleware/auth.js` or non-operation Express routes.
- Changing operation declarations, CLI flags, or wire formats.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0131-instance-drains-refused-upload-body.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/131-instance-drains-refused-upload-body.test-plan.md`
- Supersedes stopgap in: `engineering-team/decisions/graph-operations-first-slice/0130-cli-sends-and-receives-files.md`
