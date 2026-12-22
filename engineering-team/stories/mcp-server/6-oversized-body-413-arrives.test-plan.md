# Test Plan: Story 6 — A body over the cap always gets its 413, never a reset

**Story:** `engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md`
**ADR:** none. Architecture was skipped as obvious, so this plan names the seam the tests use (§ The seam), to be ratified at the Test Design gate.
**Date:** 2026-12-22

## The seam

The tests need one thing that doesn't exist yet. `clients/mcp/src/oauth/limits.js`, which holds the body caps, exports:

- **`OVERSIZED_BODY_DRAIN_MS`**, the bound: `10000`.
- **`OVERSIZED_BODY_DRAIN_BYTES`**, the ceiling: `8 * 1024 * 1024`. *(Added at review round 1, finding 4.)*
- **`drainOversizedBody(req, next, { maxBytes = MAX_MCP_BODY_BYTES, ms = OVERSIZED_BODY_DRAIN_MS, drainBytes = OVERSIZED_BODY_DRAIN_BYTES } = {})`**, which calls `next()` exactly once, or never:
  - **At once, before it returns, with the body untouched**, when the request's method is GET or HEAD, or its declared `Content-Length` is missing or at most `maxBytes`.
  - **Otherwise it reads the body and throws it away.** It calls `next()` when the body has all arrived, when `ms` has passed, or as soon as more than `drainBytes` has been thrown away, whichever comes first.
  - **At either limit it pauses the request first**, so `next()` sees `req.readableFlowing` false and nothing more is read. *(Added at review round 2, R2-N2.)*
  - **Never**, when the request closes first.

`clients/mcp/src/http.js` calls it for every request, in front of `toNodeHandler`, with `next` handing the request to the adapter inside `peerStorage.run`.

## Coverage map

The three tests, L5, L6 and L7, are in `test/mcp-server-http.test.js`, after L2.

| Criterion | Test | Level |
|---|---|---|
| AC1 — the 413 arrives, every time | **L5:** 40 two-MB posts in a row to `/mcp` on the spawned `tapestry-mcp --http`, each 413, then one 2 MB post to `/oauth/token`, 413. A failure names each outcome, a reset as its cause code (`EPIPE`, `ECONNRESET`). | integration (child process, loopback) |
| AC1 — the adapter gets an over-cap body only once all of it has arrived | **L6**, first block: bodies of the cap + 1 byte and twice the cap, sent whole. Each gets 413, and reaches `next` once, not before `drainOversizedBody` returned, with `req.complete` true. After the bound has passed, still once. | unit (in-process `http` server, the real `toNodeHandler`) |
| AC2 — the wait is bounded | **L6**, second block: a raw socket declares 5 MiB, sends 64 KiB, then nothing. With `ms: 300`, the adapter gets the request once, no sooner than 280 ms after it arrived, with `req.complete` false. `req.readableFlowing` is false by then: the drain paused it *(R2-N2)*. Its 413 comes back and the connection closes within 5.3 s. | unit |
| AC2 — the byte ceiling *(added at review round 1, finding 4)* | **L7:** an in-process server with the time bound set far off (`ms: 60000`). A body of exactly 8 MiB, sent whole, gets 413 and reaches `next` once with `req.complete` true. A raw socket then declares 20 MiB and sends as fast as the socket takes it: `next` runs once, within 10 s, with `req.complete` false, `req.readableFlowing` false, and the socket's `bytesRead` over 8 MiB and at most 8 MiB + 128 KiB (one socket read is at most 64 KiB). The connection closes, and when it has, the server has read at most 8 MiB + 256 KiB. A body of 8 MiB + 64 KiB sent whole, whose last bytes cross the ceiling, reaches `next` exactly once, still once 300 ms after its connection closed. `OVERSIZED_BODY_DRAIN_BYTES` is 8 MiB. *(The pause, the tighter bounds and the body just over 8 MiB were added at review round 2, R2-N1 to R2-N3.)* | unit |
| AC2 — a client that goes away | **L6**, third block: the same raw request, then the client destroys its socket once the request has reached the server. 400 ms past the bound, `next` has not been called. | unit |
| AC3 — the caps and the 413 unchanged | **L6** checks `MAX_MCP_BODY_BYTES` is still 1 MiB and `OVERSIZED_BODY_DRAIN_MS` is 10 000. **L5** checks the 413 is the adapter's own: `Connection: close`, JSON-RPC 2.0, error `-32000` with "Payload Too Large", `id` null. **L2** is unchanged, and still checks the three OAuth routes at 20 KB. | integration, unit |
| AC3 — at or under the cap, GET, HEAD and no declared length go straight through | **L6**, last block: a POST declared at exactly the cap, a small POST, a chunked POST, and a GET and a HEAD each declaring a 2 MiB body. Each gets the adapter's 200, and reached `next` before `drainOversizedBody` returned, with `req.readableFlowing` still null (no one has read the body). The GET and HEAD each ignore errors on their own socket: the server answers without reading their bodies, so the socket can be reset once the answer is in, at a moment when Node has no handler on it *(R2-B1)*. | unit |
| AC3 — the whole suite passes | All of `test/mcp-server-http.test.js`. | — |

## Edge cases

- [x] **The boundary.** Declared at exactly the cap goes straight through; the cap + 1 is drained (L6).
- [x] **A timer left running.** L6 waits past the bound and checks a whole body still reached the adapter once.
- [ ] **The default bound.** `ms` defaults to `OVERSIZED_BODY_DRAIN_MS`, and `http.js` passes no `ms`. No test waits 10 s to see it; the Reviewer checks it by reading.
- [ ] **A chunked body over the cap.** Out of scope (ledger row `2026-12-22-mcp-http-chunked-oversized-body-reset`). L6's chunked POST is under the cap and checks only that it goes straight through.

## Each check fails on the build it guards against

Each was tried on 2026-12-22 against a scratch `drainOversizedBody` wired into `http.js` (`tmp/mcp-l2/scratch-impl.js`), not committed:

| Scratch build | Result |
|---|---|
| Correct | L2, L5 and L6 pass. |
| With the ceiling: only the constant, no ceiling *(review round 1, finding 4)* | L7 fails: the drain read all 20 MiB and handed the request on with `req.complete` true. |
| Helper exported, `http.js` not wired | L5 fails: 6 of 40 resets. |
| No bound | L6 fails: the stalled request is still open after 5.3 s. |
| `next` also called when the client goes away | L6 fails: the abandoned request reached the adapter. |
| Every POST drained, under the cap too | L6 fails: the POST at the cap didn't go straight through. |

**Round 2's builds** (review round 2, R2-N1 to R2-N3), tried on 2026-12-22 by `tmp/mcp-l2/mutants-r2.js` against the committed helper, each restored after its run, in a copy of the suite cut to L6 and L7 (`tmp/mcp-l2/mutants-r2.log`):

| Build | Result |
|---|---|
| No pause at either limit (round 1's helper) | L6 and L7 fail: `req.readableFlowing` was true when the adapter got the request. With those two checks taken out, L7 still fails on the bytes read at the close: 8.6 to 9.7 MiB in 3 of 3 runs (`mutants-r2-noflag.log`). *(Corrected at review round 3, R3-N1: this row first quoted all six runs in that log, in decimal MB.)* |
| Ceiling 512 KiB high | L7 fails: 8,945,663 bytes read when the request was handed on. |
| Ceiling one byte low (`>=`) | L7 fails: the 8 MiB body reached the adapter before it had all arrived. |
| No guard and no pause | L6 and L7 fail on the pause. With the pause and close checks taken out, the body of 8 MiB + 64 KiB reached the adapter twice, and its second answer crashed the test process with `ERR_HTTP_HEADERS_SENT` (`mutant-noguard-nopause-justover.log`). |
| No guard, with the pause | Passes. A paused stream never emits `end`, so nothing can hand the request on twice; the guard is the second line. |
| Pause, then resume one `setImmediate` after handing on | Passes, 3 of 3. The connection closes so soon after the 413 that little more is read. Not caught. |
| Pause, then resume straight after handing on, in the same tick | L7 fails: 9,649,707 bytes read at the close. Tried by review round 3, not by `mutants-r2.js`. *(Row added at review round 3, R3-N2: the row above first said this build passes.)* |

**R2-B1, the GET and HEAD's socket.** `tmp/mcp-l2/l6-get-head-loop.mjs` loops L6's last block as committed, 120 times, against the committed helper (`l6-get-head-loop.log`). With the socket's error listener: 0 uncaught errors, and 129 resets that the listener caught. Without it, the control: 12 uncaught `EPIPE`, each of which would have ended the suite. All 240 answers were 200 both ways.

The guard against a second call matters again once the pause is gone. Round 1's note here said a build without it behaves correctly, but that stopped being true with the ceiling (R2-N1): the row above shows such a build.

## Test infrastructure

- Node's own runner (the suite's `run()`), through the gate's registry entry `mcp-server-http.test.js`.
- `clients/mcp/node_modules` must be installed (`npm ci` in `clients/mcp`, as CI does).
- No stack, no Concept Graph API, no firmware. L5 uses the suite's throwaway instance (`test/helpers/externalCliServer.js`) and a spawned `tapestry-mcp --http`. L6 starts its own server in the test process on a free loopback port.
- L5 adds about 1 s to the suite, L6 about 1.5 s (most of it the 300 ms bound, waited three times), and L7 under 2 s (about 37 MiB over loopback, and a 300 ms wait).

## How to run

On this Mac, only through a wrapper that stubs `curl` and `docker` and points `BRAINSTORM_CONF_PATH` at a dead config (never the full `npm test`, which writes to the local instance):

```
<safe-run.sh> test/mcp-server-http.test.js
```

On CI it runs in the stack-free gate.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-22, on branch `fix/mcp-http-oversized-body-drain` at `76a41f09c` plus this phase's test changes, under Node 22.23.1, through the wrapper (`safebin:` 0), in 48 s:

```
  FAIL - L5: a body over the cap gets its 413 every time, never a reset: 40 two-MB posts to /mcp in a row, then one to /oauth/token, and the 413 is the adapter's own (mcp-server #6 AC1, AC3)
    Error: every 2 MB post to /mcp must get 413, none a reset ("fetch failed"); got {"413":38,"fetch failed: EPIPE":1,"fetch failed: ECONNRESET":1}
  FAIL - L6: drainOversizedBody reads and throws away a body declared over the cap before the adapter answers, for at most its bound; …
    Error: the bound story 6 approved is 10 s; got undefined
mcp-server-http: 61 passed, 2 failed, 0 skipped
```

- **L5 fails for the bug:** 2 of 40 posts were reset. Across the runs here, 2 to 6 of 40 were.
- **L6 fails because the seam isn't there yet.** It stops at its first check, the bound's constant.
- **Every other test passes,** L2 included.

**L7, added at review round 1 (finding 4),** failed on 2026-12-22 at `b2b4e273e` plus its own test change, through the wrapper, in a copy of the suite cut to L5, L6 and L7:

```
  FAIL - L7: drainOversizedBody throws away at most 8 MiB of a body declared over the cap: …
    Error: the byte ceiling is 8 MiB, as the instance's own drain (src/operations/http.js); got undefined
```

It fails because the ceiling isn't there yet. L5 and L6 passed.

**Round 2's test changes (R2-B1, R2-N1 to R2-N3)** failed on 2026-12-22 at `31f2332ca` plus those changes, through the wrapper, in a copy of the suite cut to L6 and L7:

```
  FAIL - L6: …
    Error: at the bound the drain must stop reading (pause the request) before the adapter has it; got flowing true
  FAIL - L7: …
    Error: past the ceiling the drain must stop reading (pause the request) before the adapter has it; got flowing true
```

Both fail because the drain doesn't pause yet. L6's change for R2-B1 doesn't fail on any build: it removes a crash of the test process, and the loop that shows it is under § Each check fails on the build it guards against.
