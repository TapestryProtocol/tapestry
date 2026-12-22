# ADR 0131: The instance drains a refused upload body before closing

**Status:** Proposed. The owner accepts it by merging the pull request that holds it.
**Date:** 2026-12-21
**Story:** `engineering-team/stories/graph-operations-first-slice/131-instance-drains-refused-upload-body.md`
**Amends:** ADR `graph-operations-first-slice/0130` (Amendment 1: replaces the mid-upload refusal stopgap and records the instance's drain bound).
**Builds on:** ADR `graph-operations-foundation/0001` (operations HTTP routes), ADR `graph-operations-foundation/0002` Decision 10 (file bodies and file results on the server and internal CLI), ADR `graph-operations-first-slice/0130` (external CLI file transfers).

## Context

`src/operations/http.js` previously handled early refusals (before a request body was read to completion) in two different ways, each with its own failure mode:

1. **File-body early-refusal paths closed the socket with unread bytes in flight.** File-body `Content-Type` (415) and declared `Content-Length` (413) checks, `callOperation` input validation (400), mid-stream operation refusals (such as `lifecycle upload-backup` refusing `422 not-a-backup` on a bad tar member), chunked `limitStream` `413 too-large`, and errors before or during reading `context.body` (500) ran after setting `Connection: close` and called `res.status(status).json(body)`. Closing a TCP socket while the sender still has bytes in flight or unread in the kernel receive buffer triggers a TCP `RST`. When the client receives `RST` before reading the buffered HTTP response, the kernel drops the unread response and fails the client with `EPIPE` or `ECONNRESET`. On loopback, `clients/cli` lost roughly one in four 4 MiB mid-upload refusals, exiting 3 instead of printing the refusal JSON and exiting 1.
2. **Access `gate` (401/403) and non-file-body POST `415 wrong-content-type` kept the connection alive and read without a byte bound.** `gate` ran before file-body routes set `Connection: close`, and the non-file-body POST `415` path never set `Connection: close` at all. Those responses went out keep-alive, leaving Node's HTTP server to read the rest of the incoming body without a byte bound until its own timeouts.

At the same time, the server must never read an unbounded amount of data or wait indefinitely on a refused upload: an operation like `lifecycle upload-backup` accepts up to 8 GiB + 64 MiB, and a malicious or broken sender could otherwise flood bytes or hold a connection open indefinitely. Routing both groups through one shared bounded drain helper fixes the early-close resets on file-body refusals and puts the `gate` (401/403) and non-file-body POST `415` paths under the same strict byte and time bounds while closing the connection cleanly.

## Options considered

### Ordering of response write and body drain

- **Option A — Write the full `Content-Length` JSON response with `Connection: close` first, then drain unread request bytes up to the byte and time bounds before ending or destroying the socket (chosen).**
  - Because `Content-Type`, `Content-Length`, `Connection: close`, and all response bytes are flushed before `res.end()`, any HTTP/1.1 client that reads while writing (`clients/cli`, `curl`, `fetch`) receives the refusal immediately, stops uploading, and closes its side cleanly — even on uploads much larger than the byte bound (such as 200 MiB).
  - Headers-only oversized requests (`Content-Length: 20 GiB` with no body sent, such as `declaredOnly` checks) receive 413 immediately and close within milliseconds instead of waiting for the full time bound. (Node answers `Expect: 100-continue` automatically before route handlers run, so `100-continue` clients send their body and go through the same bounded drain as any other sender.)
  - Non-interleaving clients that write their full body before reading the response still succeed cleanly whenever the remaining body fits within the byte and time bounds: the server drains until `req` ends and then closes with a clean `FIN`.
  - Senders that keep writing past the byte bound or stall past the time bound are cut off immediately via socket destruction.
- **Option B — Drain the request body first, then write the JSON response and close.**
  - Blocks headers-only 413 requests and slow senders for the entire time bound before sending any response bytes.
  - Forces clients uploading a large bad archive (e.g. 200 MiB) to keep pumping bytes past the drain bound because they cannot see the refusal while draining, causing the refusal to be lost whenever the total file exceeds the bound.

### Drain bounds

- **Chosen: 8 MiB (`REFUSED_BODY_DRAIN_BYTES = 8 * 1024 * 1024`) and 2 seconds (`REFUSED_BODY_DRAIN_MS = 2000`).**
  - Draining discards each chunk on arrival without buffering (O(1) heap memory).
  - Clients that read while writing (`clients/cli`'s `sendFile`, `curl`, `fetch`) receive the refusal reliably even with smaller byte bounds and on uploads much larger than 8 MiB (such as 200 MiB), because the response flushes immediately and stops the upload.
  - **Why 8 MiB:** 8 MiB is sized for non-interleaving senders that write their entire body before reading the response (`RD5`), letting bodies up to ~8 MiB receive the refusal cleanly (2× margin over `CF11`'s 4 MiB fixture) while staying tiny relative to `import file` (64 MiB) and `lifecycle upload-backup` (0.1% of 8 GiB + 64 MiB).
  - **Why 2 seconds:** 2 seconds allows several WAN round trips for a client to receive the refusal and close, while cutting off stalled connections quickly.
  - A direct WAN client with a bandwidth-delay product above 8 MiB and no reverse proxy in front could exceed the byte bound before receiving the refusal, in which case the CLI falls back to its closed-while-sending message (exit 3).

### Cost trade-off and concurrency

- **Who can reach the drain.** In the running instance, every `/api/tapestry/<group>/<name>` route passes the central access check (`src/middleware/auth.js`) first, which enforces each operation's declared `access` from `src/operations/routeTable.js`. Visitors and unauthorized callers are refused before `operationHandler` runs, so `operationHandler`'s drain runs in practice only for owner, admin, and direct-local callers; its internal `gate` (401/403) is a second defense-in-depth check that remote unauthorized callers do not reach.
- **Measured per-connection and concurrent cost.** Measured on loopback with `registerOperationRoutes` mounted directly (exposing `gate` as well) over 8-second windows:

  | Scenario | Previous behaviour | With bounded drain |
  |---|---|---|
  | 200 concurrent 401 floods (1 GiB declared) | 200 sockets still open at 8 s, 35 GB read, peak RSS 322 MB, max event-loop lag 28 ms | all 200 closed by 0.8 s, 1.6 GB read (~8 MiB each), peak RSS 329 MB, V8 heap 12 MB, max event-loop lag 26 ms |
  | 500 concurrent 401 stalled senders (1 KiB sent) | held ~6 s | cut off at 2.0 s |
  | 200 concurrent local `mid-refuse` floods | closed in 40 ms, 64 of 200 refusals lost, peak RSS 104 MB | all 200 refusals delivered, closed by 0.7 s, 1.6 GB read, peak RSS 218 MB, V8 heap 12.8 MB, max event-loop lag 20 ms |
  | 500 concurrent local stalled senders | closed in 50 ms | cut off at 2.05 s |

  V8 heap stays flat (~12–13 MB) because incoming chunks are discarded immediately rather than buffered; higher peak RSS during fast floods is transient kernel/socket buffer churn, not retained memory.
- **Why no global concurrency cap is added.** Each drain is O(1) in heap memory and strictly bounded in bytes (8 MiB) and time (2 s); only trusted callers (owner, admin, and direct-local) reach `operationHandler` in the running instance; and on the `gate` (401/403) and non-file-body POST `415` paths, this change is strictly cheaper and bounded where previously those connections stayed open and read indefinitely.

## Decision

1. **One shared helper in `src/operations/http.js`.**
   - Export `REFUSED_BODY_DRAIN_BYTES` (`8 * 1024 * 1024`), `REFUSED_BODY_DRAIN_MS` (`2000`), `answerJson`, and `drainRequestBody` alongside `registerOperationRoutes`, `callerOf`, and `gate`.
   - `registerOperationRoutes(app, { dir, drainBytes, drainMs } = {})` accepts optional drain overrides (defaulting to the exported constants) for deterministic testing without altering production callers.
2. **All early-answer paths share `answerJson`.**
   - Every JSON response path in `operationHandler(op)` — `gate` (401/403), file-body `415`, file-body declared `413`, non-file-body POST `415`, `callOperation` answers, and `catch (err)` when the body is unread — goes through `answerJson`.
   - Fast path: when the request has no incoming body (`GET`, `Content-Length: 0`) or the body is already complete (`req.complete`, such as normal `express.json()` POSTs or uploads read to EOF), `answerJson` detaches any `limitStream`, sets `Connection: close` if an incoming body was never read out of the stream, and delegates directly to `res.status(status).json(payload)`.
   - Non-file-body POST `415` now closes the connection: a non-JSON POST refused with `415 wrong-content-type` (even with a small body, such as `text/plain`) previously answered keep-alive and now answers with `Connection: close`, so any request pipelined behind it on the same socket is dropped. `application/json` POSTs (whether 2xx, 400, or 401/403 after parsing) stay keep-alive and continue to reuse the socket.
   - Unread-body path: `answerJson` serializes `JSON.stringify(payload)` first (preserving the pre-headers catch path for unserializable values), unpipes and destroys any attached `limitStream` (`body`) and silences late `req` error events, writes status + `Content-Type: application/json; charset=utf-8` + `Content-Length` + `Connection: close` + full JSON bytes via `res.write`, then calls `drainRequestBody(req, { maxBytes, maxMs })`.
   - If the request ends or the peer closes within the bounds, `answerJson` calls `res.end()` cleanly (`FIN`, zero unread bytes). If either the 8 MiB byte bound or 2-second time bound is exceeded, `answerJson` destroys the socket immediately so the connection cannot be held open.
3. **CLI fallback preserved for past-the-bound closes.**
   - `clients/cli/src/files.js` keeps its `EPIPE`/`ECONNRESET` closed-while-sending error message (exit 3) for transfers cut off past the instance's 8 MiB / 2-second bound or dropped by a proxy or network fault.
   - `CF11` in `test/operations/cli-files-agent-through-cli.test.js` requires exit 1 with the instance's 422 JSON refusal for its 4 MiB mid-upload refusal.

## Consequences

- Mid-upload and pre-read refusals within 8 MiB and 2 seconds reliably reach the external CLI and any other HTTP client without being lost to TCP resets.
- `gate` (401/403) and non-file-body POST `415` refusals are now strictly bounded (8 MiB / 2 s) and close the connection cleanly rather than keeping it open and reading indefinitely.
- `lifecycle upload-backup` and `import file` refusals (including `not-a-backup`, `too-large`, `wrong-content-type`, `missing-input`, and `busy`) return their JSON refusal consistently rather than intermittently falling back to exit 3.
- V8 heap stays O(1) during draining; runaway senders are disconnected at 8 MiB and stalled senders at 2 seconds.
- `clients/cli/README.md`, `clients/cli/src/files.js`, ADR 0130 (Amendment 1), Story 130, and Story 130's test plan state the 8 MiB / 2-second bound and retire the stopgap note.
- **Stopgaps:** none. Losing a refusal past the 8 MiB / 2-second bound (or on a direct WAN link whose bandwidth-delay product exceeds 8 MiB with no proxy in front) is a stated limit, not a stopgap.
- **Firmware reinstall required?** No: no concept, rule, or firmware file changes.
