# ADR 0131: The instance drains a refused upload body before closing

**Status:** Proposed. The owner accepts it by merging the pull request that holds it.
**Date:** 2026-12-21
**Story:** `engineering-team/stories/graph-operations-first-slice/131-instance-drains-refused-upload-body.md`
**Amends:** ADR `graph-operations-first-slice/0130` (Consequences: removes the mid-upload refusal stopgap and records the instance's drain bound); ADR `graph-operations-foundation/0002` Decision 10 (file-body routes drain unread bytes up to a bound before closing on early answers).
**Builds on:** ADR `graph-operations-foundation/0001` (operations HTTP routes), ADR `graph-operations-foundation/0002` Decision 10 (file bodies), ADR `graph-operations-first-slice/0130` (external CLI file transfers).

## Context

When `src/operations/http.js` refuses a request before its body has been read to completion — in `gate` (401/403), file-body `Content-Type` (415) or declared `Content-Length` (413) checks, non-file-body POST `Content-Type` (415), `callOperation` input validation (400), mid-stream operation refusals (such as `lifecycle upload-backup` refusing `422 not-a-backup` on a bad tar member), chunked `limitStream` `413 too-large`, or an error before/during reading `context.body` (500) — calling `res.status(status).json(body)` with `Connection: close` immediately closed the TCP socket while the sender still had bytes in flight or unread in the server's receive buffer.

Closing a TCP socket with unread receive bytes causes the OS kernel to send a TCP `RST`. When the client receives `RST` before reading the buffered HTTP response, the kernel drops the unread response and fails the client with `EPIPE` or `ECONNRESET`. On loopback, `clients/cli` lost roughly one in four 4 MiB mid-upload refusals, exiting 3 instead of printing the refusal JSON and exiting 1.

At the same time, the server must never read an unbounded amount of data or wait indefinitely on a refused upload: an operation like `lifecycle upload-backup` accepts up to 8 GiB, and a malicious or broken sender could hold a connection open forever.

## Options considered

### Ordering of response write and body drain

- **Option A — Write the full `Content-Length` JSON response with `Connection: close` first, then drain unread request bytes up to the byte and time bounds before ending or destroying the socket (chosen).**
  - Because `Content-Type`, `Content-Length`, `Connection: close`, and all response bytes are flushed before `res.end()`, any HTTP/1.1 client that reads while writing (`clients/cli`, `curl`, `fetch`) receives the refusal immediately, stops uploading, and closes its side cleanly — even on uploads much larger than the byte bound.
  - Headers-only oversized requests (`Content-Length: 20 GiB` with no body sent, such as `declaredOnly` checks or `Expect: 100-continue` clients) receive 413 immediately and close within milliseconds instead of waiting for the full time bound.
  - Non-interleaving clients that write their full body before reading the response still succeed cleanly whenever the remaining body fits within the byte and time bounds: the server drains until `req` ends and then closes with a clean `FIN`.
  - Senders that keep writing past the byte bound or stall past the time bound are cut off immediately via socket destruction.
- **Option B — Drain the request body first, then write the JSON response and close.**
  - Blocks headers-only 413 requests and slow senders for the entire time bound before sending any response bytes.
  - Forces clients uploading a large bad archive (e.g. 200 MiB) to keep pumping bytes past the drain bound because they cannot see the refusal while draining, causing the refusal to be lost whenever the total file exceeds the bound.

### Drain bounds

- **Chosen: 8 MiB (`REFUSED_BODY_DRAIN_BYTES = 8 * 1024 * 1024`) and 2 seconds (`REFUSED_BODY_DRAIN_MS = 2000`).**
  - Draining discards each chunk on arrival without buffering (O(1) memory).
  - 8 MiB comfortably absorbs loopback TCP bursts and 4 MiB bodies refused at byte 0 (2× margin over `CF11`'s 4 MiB fixture) while staying tiny relative to `import file` (64 MiB) and `upload-backup` (8 GiB).
  - 2 seconds allows several WAN round trips for a client to receive the refusal and close, while cutting off stalled connections quickly.
  - Smaller byte bounds (such as 256 KiB or 1 MiB) were measured to trip on macOS loopback where kernel socket buffers hold 1.5–3.5 MiB in flight before a client's response handler stops writing.

## Decision

1. **One shared helper in `src/operations/http.js`.**
   - Export `REFUSED_BODY_DRAIN_BYTES` (`8 * 1024 * 1024`), `REFUSED_BODY_DRAIN_MS` (`2000`), `answerJson`, and `drainRequestBody` alongside `registerOperationRoutes`, `callerOf`, and `gate`.
   - `registerOperationRoutes(app, { dir, drainBytes, drainMs } = {})` accepts optional drain overrides (defaulting to the exported constants) for deterministic testing without altering production callers.
2. **All early-answer paths share `answerJson`.**
   - Every JSON response path in `operationHandler(op)` — `gate` (401/403), file-body `415`, file-body declared `413`, non-file-body POST `415`, `callOperation` answers, and `catch (err)` when the body is unread — goes through `answerJson`.
   - Fast path: when the request has no incoming body (`GET`, `Content-Length: 0`) or the body is already complete (`req.complete`, such as normal `express.json()` POSTs or uploads read to EOF), `answerJson` detaches any `limitStream`, sets `Connection: close` if an incoming body was never read out of the stream, and delegates directly to `res.status(status).json(payload)`.
   - Unread-body path: `answerJson` serializes `JSON.stringify(payload)` first (preserving the pre-headers catch path for unserializable values), unpipes and destroys any attached `limitStream` (`body`) and silences late `req` error events, writes status + `Content-Type: application/json; charset=utf-8` + `Content-Length` + `Connection: close` + full JSON bytes via `res.write`, then calls `drainRequestBody(req, { maxBytes, maxMs })`.
   - If the request ends or the peer closes within the bounds, `answerJson` calls `res.end()` cleanly (`FIN`, zero unread bytes). If either the 8 MiB byte bound or 2-second time bound is exceeded, `answerJson` destroys the socket immediately so the connection cannot be held open.
3. **CLI fallback preserved for past-the-bound closes.**
   - `clients/cli/src/files.js` keeps its `EPIPE`/`ECONNRESET` closed-while-sending error message (exit 3) for transfers cut off past the instance's 8 MiB / 2-second bound or dropped by a proxy or network fault.
   - `CF11` in `test/operations/cli-files-agent-through-cli.test.js` requires exit 1 with the instance's 422 JSON refusal for its 4 MiB mid-upload refusal.

## Consequences

- Mid-upload and pre-read refusals within 8 MiB and 2 seconds reliably reach the external CLI and any other HTTP client without being lost to TCP resets.
- `lifecycle upload-backup` and `import file` refusals (including `not-a-backup`, `too-large`, `wrong-content-type`, `missing-input`, and `busy`) return their JSON refusal consistently rather than intermittently falling back to exit 3.
- Memory stays O(1) during draining; runaway senders are disconnected at 8 MiB and stalled senders at 2 seconds.
- `clients/cli/README.md`, `clients/cli/src/files.js`, ADR 0130, Story 130, and Story 130's test plan are updated to state the 8 MiB / 2-second bound and remove the stopgap note.
- **Stopgaps:** none.
- **Firmware reinstall required?** No: no concept, rule, or firmware file changes.
