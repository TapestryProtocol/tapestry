# Review: Story 6 — A body over the cap always gets its 413, never a reset

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff 3a0772b46..HEAD` on branch `fix/mcp-http-oversized-body-drain` (HEAD `30e1655f9`; base `3a0772b46`, the merge base with `origin/staging`). Five commits:
- planning `1edc75b34`;
- approval at the planning gate `76a41f09c`;
- failing tests `06cda3399`;
- the fix `7a8a82001`;
- implementation evidence `30e1655f9`.

`origin/staging` has moved to `47d5e4a44` since the base. Its 29 new commits change no file this diff touches (`comm -12` of the two name lists is empty), and none of them is a second fix for L2. Staging's `graph-operations-first-slice` #131 drains a refused upload on the *instance* (`src/operations/http.js`), a different server.

Bug at Standard strictness. Architecture was skipped as obvious, so there is no ADR. The story's § Fix shape stands in for one, and the test plan's § The seam names the interface, approved at the Test Design gate.

**Independent check:** not applied (optional; workflow 5 recommends it for docs-mode stories).

## Quality gates (run by reviewer, not trusted)

This Mac never runs the full `npm test`: its local container is a live instance. Every run below went through the safe wrapper (`safe-run.sh` in the session scratchpad):
- stub `curl` and `docker` first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

My logs and scripts are in the session scratchpad's `review/` folder.

- [x] **The suite alone,** `test/mcp-server-http.test.js`: `mcp-server-http: 63 passed, 0 failed, 0 skipped`, exit 0, `safebin:` 0 (`review/suite-1.log`). L2, L5 and L6 pass.
- [x] **The scoped gate,** through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`). It runs 11 suites, chosen from the final diff:
  - `mcp-server-http`, the suite under test;
  - `mcp-server`, which reads `clients/mcp/README.md`;
  - `ci-test-job`, `gate-side-by-side`, `llms-txt`, `information-for-agents` and `live-link-checks`, which read OPERATIONS.md §15. `live-link-checks` (its E1 reads §15) was not in the Implementer's list;
  - `harness-lint`, `session-start`, `ledger-row-ids` and `rollup-scanners`, for the ledger rows, epic, book and story.

  `npm run gate:status -- --run 20261222T033840Z-40366-eca5` (record path omitted):
  `20261222T033840Z-40366-eca5 [s6-review] started 2026-12-22T03:38:40.686Z on 30e1655f+dirty — PASS, exit 0, 388 passed, 0 failed, 41 skipped, 11/11 suites`
  `safebin:` 0. The 41 skips are `llms-txt`'s 16 and `information-for-agents`' 25 live checks, the same skips as the Implementer's run.
- [x] **The two suites that scan every test file,** `gate-result-record` and `stack-free-npm-test`, because a test file changed:
  `20261222T034620Z-12381-522d [s6-review-scan] started 2026-12-22T03:46:20.800Z on 30e1655f+dirty — PASS, exit 0, 40 passed, 0 failed, 1 skipped, 2/2 suites`
  `safebin:` 0.
- [x] **`+dirty`** in both records comes from one untracked path, `clients/mcp/node_modules`, a link to a sibling worktree's install, as the brief describes. `git status --short` shows nothing else.
- [x] _`npm run test:playwright` — not applicable: no browser or UI change._
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### My own reproduction (not the Implementer's scripts)

`review/repro.mjs`: an in-process `http` server on a free loopback port around the real `toNodeHandler` (`@modelcontextprotocol/node` 2.1.3, cap `MAX_MCP_BODY_BYTES`), with fetch posting 2 MB bodies one after another. It imports the committed `drainOversizedBody` from `clients/mcp/src/oauth/limits.js`. All three runs were on Node 22.23.1:

| Server | Posts | Outcome |
|---|---|---|
| adapter alone | 200 declared | 87 × 413, 103 × `ECONNRESET`, 10 × `EPIPE` |
| committed helper in front | 200 declared | 200 × 413 |
| committed helper in front | 100 chunked (no `Content-Length`) | 52 × 413, 45 × `EPIPE`, 3 × `ECONNRESET` |

The bug reproduces, the fix removes it, and the chunked case the story leaves out is still lost about half the time, as its ledger row says.

### My mutants of the committed helper

`review/mutants.sh`, run against the committed suite. Each mutant was applied to `clients/mcp/src/oauth/limits.js` **in the worktree**, the suite was run through the wrapper, and the file was restored with `git checkout -- clients/mcp/src/oauth/limits.js` straight after, from an exit trap. Afterwards `git diff --quiet HEAD -- clients/mcp/src/oauth/limits.js` held and `git status --short` showed only the `node_modules` link. Neither mutant is copied from the test plan's table, and the first isn't in it at all.

| Mutant | Result |
|---|---|
| `declared > maxBytes` becomes `declared >= maxBytes` (a body at exactly the cap is drained) | L6 fails: "POST declared at the cap must go to the adapter at once, its body not yet read; got … `"sync":false,"flowing":true`" (62 passed, 1 failed) |
| `close` hands on too (`settle(true)`) | L6 fails: "a request whose client went away must never reach the adapter; got … `"calls":1` … `"calledAfter":11`" (62 passed, 1 failed) |

The second run also measures the margin in L6's "client goes away" block: the server handled the close 11 ms after the request arrived, against the 300 ms bound.

## Root-cause claims, checked against the sources

| Claim (story § Background, ledger row) | Checked against | Holds? |
|---|---|---|
| The adapter refuses a body whose declared length is over the cap without reading any of it | `node_modules/@modelcontextprotocol/node/dist/index.mjs:415`: `Number(singleHeaderValue(req.headers["content-length"])) > maxRequestBodySize` throws before the read loop at :417–424, and only when the method isn't GET or HEAD (:414) | Yes |
| It answers 413 with `Connection: close`, JSON-RPC error `-32000`, `id` null | same file :316–325 | Yes |
| With `Connection: close`, Node closes the socket as soon as the answer is flushed, without waiting for the rest of the body | Node 22.23.1's own `_http_server` `resOnFinish`: `if (res._last) socket.destroySoon()`, which ends the socket and destroys it on `finish` | Yes |
| The reset follows from closing with the client still sending | RFC 9112 §9.6, and the reproduction above | Yes |
| "A reset makes the client's stack throw away whatever it has received but not yet read, the 413 included" | RFC 9112 §9.6 says the reset "might erase" those buffers. Node 22.23.1's bundled undici also keeps an answer through `ECONNRESET` when it has already parsed the status line and the answer isn't keep-alive, and fails on `EPIPE` whether or not the 413 has reached the client | Overstated; see non-blocking 1 |
| The OAuth routes aren't affected: a 20 KB body is read whole before the router's 16 KiB refusal | `toWebRequest` collects the whole body before `handler.fetch` (:417–424); `oauth/router.js:77–81` `readBody` reads the web `Request` | Yes |
| "On CI's slower, busier runners the client loses it more often" | 26 `test.yml` runs were created between L2 reaching staging (PR #528, 17:14Z on 2026-12-21) and 03:19Z on 2026-12-22. L2 failed in one of them (run 50914815344, attempt 1); the other failed runs' failing tests were CF18, NC1–NC5, SW24 and AB1, or none listed (`gh run view --log-failed`). That is about 1 run in 26, against 1 post in 7 here | Not supported; see non-blocking 2 |
| Node's own limit on a whole request is 300 s | `http.createServer().requestTimeout` is `300000` on Node 22.23.1 | Yes |
| Attempt 2 of run 50914815344 was started by `nousclawds4` at 02:51Z | `gh api …/runs/50914815344/attempts/2`: `nousclawds4`, `2026-12-22T02:51:22Z`, failure | Yes |
| L2 failed at line 2161 with `TypeError: fetch failed` | `tmp/mcp-l2/ci-run-50914815344-attempt1-part3.log` | Yes |

The cause is pinned correctly, and the fix acts on it. The two wording problems are in the ledger row's account of the client side and of CI, not in the diagnosis.

## Spec adherence
- [x] Every acceptance criterion has a passing test.
  - **AC1** (40 posts to `/mcp` and one to an OAuth route, all 413): L5 (`test/mcp-server-http.test.js:2189`) on the spawned `tapestry-mcp --http`. L6's first block (:2260) checks the adapter gets an over-cap body once, only after `req.complete`, and still once after the bound has passed.
  - **AC2** (bounded wait, then 413 and close): L6's second block (:2274), a raw socket that stalls after 64 KiB of a 5 MiB declaration. The adapter gets it once, no sooner than 280 ms, with `complete` false, and the 413 arrives before the close. **AC2's "client goes away"**: L6's third block (:2291); `calls` stays 0.
  - **AC3** (caps, the adapter's own 413, pass-through): L6 pins `MAX_MCP_BODY_BYTES` at 1 MiB and `OVERSIZED_BODY_DRAIN_MS` at 10 000. L5 checks the 413's `Connection: close`, `jsonrpc`, `-32000`, "Payload Too Large" and `id` null. L6's last block (:2302) checks that a POST at the cap, a small POST, a chunked POST, and a GET and a HEAD each declaring 2 MiB reach the adapter before `drainOversizedBody` returns, with `readableFlowing` still null. L2 is unchanged and passes. The whole suite passes.
- [x] No criterion is silently dropped. The test plan's unticked edge case, "the default bound", was left to the Reviewer to check by reading: `limits.js:69` defaults `ms` to `OVERSIZED_BODY_DRAIN_MS` (`:54`, `10_000`), and `http.js:163` passes no options. Confirmed.
- [x] No behavior added that isn't in the story. The helper acts only where the adapter would refuse a body unread (below).
- [x] No test changed after the failing-tests commit: `git diff 06cda3399..HEAD -- test/` is empty.

## ADR adherence (no ADR: the story's § Fix shape and the test plan's § The seam)
- [x] **Where:** `clients/mcp/src/http.js:160–168` calls `drainOversizedBody` for every request, in front of `toNodeHandler`, with `next` running the adapter inside `peerStorage.run`. This is the seam's wiring, word for word. `remoteAddress` is still read before the drain.
- [x] **Which requests:** `limits.js:70–72` hands on at once for GET and HEAD, and for a declared length missing or at most `maxBytes`. This mirrors the adapter's own test (`index.mjs:414–415`): the same method check and the same `Number(...) > cap`. Node keeps one `content-length` and drops duplicates, so the adapter's `singleHeaderValue` makes no difference. The adapter's cap (`http.js:158`) and the helper's default are the same constant, `MAX_MCP_BODY_BYTES`. If the two thresholds drifted apart, a body the adapter would accept could arrive at it already drained; L6's at-the-cap check and the `>=` mutant above guard that boundary.
- [x] **Bounded:** one timer, `OVERSIZED_BODY_DRAIN_MS` = 10 s, cleared on `end` or `close`. A `settled` flag makes `next` run once at most.
- [x] **Signature** matches the seam exactly: `drainOversizedBody(req, next, { maxBytes = MAX_MCP_BODY_BYTES, ms = OVERSIZED_BODY_DRAIN_MS } = {})`.
- [x] No new dependencies, only Node's public stream API. The SDK is unchanged, and so are the caps (`limits.js:47–48`).

## Concept-graph integrity
- [x] Handles: not applicable. No concept, schema or firmware change (`clients/mcp/` transport only).
- [x] Firmware reinstall: not needed.
- [x] `/summaries` orientation: not applicable.

## Things tests can't catch
- [x] No secrets in committed files. The added lines carry no keys, tokens or SBA pubkey.
- [x] No leftover debug logging or `console.log`, and no TODOs.
- [x] No commented-out code.
- [x] Error paths and edge cases:
  - **A client that half-sends and closes:** Node's parser errors and destroys the socket, so `close` fires and `next` never runs.
  - **A body that arrives whole and then closes:** `end` fires before `close` (auto-destroy order), so `next` runs once.
  - **A stall:** the timer hands on, the adapter answers 413 at once on the declared length without reading, and Node closes the socket, as before the fix.
  - **`Expect: 100-continue`:** Node still sends `100 Continue` on its own (out of scope, unchanged).
- [x] Concurrency and races:
  - **Within one request:** the `settled` flag stops a double hand-on. The `close` listener left after a timer hand-on is a no-op.
  - **L6's timing:** its only tight margin is the "client goes away" block, which measured 11 ms against 300 ms (above). Its other bounds only check for lateness (≥ 280 ms) or are generous (5.3 s). Each gate suite runs in its own process (`test/helpers/gateUnit.js`), so no other suite shares L6's event loop.
  - **On shutdown:** `close()` (`http.js:284–287`) can now wait up to 10 s on a drain in progress. A slow body under the cap could already hold it for up to 300 s, so this adds no new kind of delay.
- [x] Security:
  - **Holding connections:** declaring a huge `Content-Length` holds a connection for at most 10 s, where Node already lets any request take up to 300 s.
  - **Reading cost:** the bytes read are thrown away (`req.resume()` with no `data` listener), so memory doesn't grow. A fast sender can make the server read and discard for the whole 10 s, at the sender's own expense, so nothing is amplified. A body under the cap already costs the server more per byte, because the adapter buffers and decodes it. See non-blocking 4.
  - **Order:** the drain runs before routing and rate limiting, as the adapter's refusal always did.
- [x] Scope:
  - **Outside `clients/mcp/`:** the OPERATIONS.md §15 flake entry, the epic list entry, the `honest-test-gate` book's joining entry (the book is `Open`), and two ledger rows. Each is the record harness convention asks for.
  - **The bug's ledger row stays `OPEN`:** that matches precedent. NP11b's and CI17g's rows were closed in a later records commit naming the PR.

## House rules check
- [x] Concept Graph API authority respected: not applicable, no domain concepts touched.
- [x] No new lint, typecheck or build tooling.
- [x] No hardcoded SBA pubkey, and no `LEGACY_*` constant touched.

## Product-guide adherence *(when the story traces to a PRD)*
- [x] Not applicable: no PRD and no UI.

## Findings

### Blocking
None.

### Non-blocking
1. **`ledger/2026-12-22-mcp-http-oversized-body-reset.md:14`:** "A reset makes the client's stack throw away whatever it has received but not yet read, the 413 included" states as certain what RFC 9112 §9.6 says only "might" happen. It also doesn't match how Node's fetch fails:
   - Node 22.23.1's bundled undici keeps the answer through an `ECONNRESET` once it has parsed the status line and the answer isn't keep-alive. So an `ECONNRESET` "fetch failed" means the 413's head had not been parsed yet.
   - On `EPIPE`, undici fails the request on the write error alone, whether or not the 413 has reached the client.

   The diagnosis and the fix are unaffected: both need the reset gone. The story's own wording, "can wipe out the 413 at the client before the client reads it", is fine. Optional rewording: "A reset can make the client's stack throw away what it has received but not yet read (RFC 9112 §9.6). Node's fetch gives up on a write that hits the reset (`EPIPE`) whether or not the 413 has arrived, and keeps the answer on `ECONNRESET` only if it had already read the status line. It reports both as "fetch failed"."
2. **`ledger/2026-12-22-mcp-http-oversized-body-reset.md:16`:** "On CI's slower, busier runners the client loses it more often" isn't supported by the evidence:
   - Since PR #528 put L2 on staging, L2 failed in 1 of 26 CI runs (about 4% per run).
   - Here the suite's own server lost 9 posts in 60 (15% per post).

   If anything, CI loses it less often. Optional: drop the sentence, or say that CI's rate is unknown and that L2 failed once in its first 26 CI runs.
3. **`OPERATIONS.md:1200`:** "**Three failed runs were run again on request**" is now four. Run 50914815344's attempt 2 was started by `nousclawds4` at 02:51:22Z on 2026-12-22. This diff's own ledger row records that rerun (its "What was seen"), and this diff edits §15 two lines above (`:1198`) for the same run. Optional: add the run to that list and make the count four, or give it a ledger row of its own if it belongs to another story's records.
4. **`clients/mcp/src/oauth/limits.js:69–87`:** the drain is bounded by time only. A sender on a fast link can make the server read and throw away data for the full 10 s; on loopback that's gigabytes. Staging's instance-side counterpart (`graph-operations-first-slice` #131) bounds its drain by bytes too (8 MiB) as well as time (2 s). Nothing here is amplified: the sender pays for every byte, and AC2's time bound was approved with the story. Optional follow-up: a byte ceiling, or skipping the drain above some declared length, if the owner wants the two servers to match.

### Harness friction
1. None.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place, by the session that committed this review, in the same commit.
- [x] Completion detection: done by the committing session, and reported in the chat, not here.

---

## Round 2

**Date:** 2026-12-22
**Diff:** `git diff b2b4e273e..HEAD` (HEAD `a6645de3e`), four commits on top of round 1's review:
- the failing L7, with AC2's new bullet and the test plan's amended seam, coverage row and mutation row, `42ca15756`;
- the byte ceiling, `edd3ea395`;
- findings 1 to 3, `0d640fe88`;
- the story's evidence, `a6645de3e`.

The whole change is still `git diff 3a0772b46..HEAD`. The test came first: `edd3ea395` touches no test, and `git diff --stat 42ca15756..HEAD -- test/` is empty.

My scripts and logs are in the session scratchpad's `review2/` folder. Every run went through the safe wrapper, and each log has 0 `safebin:` lines. Where a mutant edited `clients/mcp/src/oauth/limits.js` in the worktree, an exit trap restored it with `git checkout --` straight after. At the end `git diff --quiet HEAD -- clients/mcp/src/oauth/limits.js` held, and `git status --short` showed only `clients/mcp/node_modules`.

### Round 1's findings, checked

| Round 1 | The line that now addresses it | Holds |
|---|---|---|
| **1,** the reset always throws the 413 away | Ledger row `:14`: "A reset can make the client's stack throw away what it has received but not yet read (RFC 9112 §9.6 …). Node's fetch gives up on a write that hits the reset (`EPIPE`) whether or not the 413 has arrived. It keeps the answer on `ECONNRESET` only if it had already read the 413's status line." | **Yes, but one word is wrong.** This is my round-1 wording, so I checked it again in Node 22.23.1's bundled undici, read from the binary's built-ins. On `ECONNRESET`, its socket `error` handler finishes the response if `parser.statusCode` is set and the answer isn't keep-alive. On any other code, `EPIPE` included, it stores the error, and its `close` handler fails the running request with it. But `statusCode` is set in `onHeadersComplete`, once the whole head has arrived, not just the status line (R2-N5). |
| **2,** "CI's runners lose it more often" | Ledger row `:16`: "How often CI loses it isn't known. By review round 1's count, L2 failed in 1 of the 26 CI runs since it reached `staging`, against 9 posts in 60 here." | **Yes.** The figures are those in round 1's root-cause table. |
| **3,** §15 says three reruns | OPERATIONS.md `:1200` now says "Four failed runs …", and `:1203` adds run 50914815344 | **Yes.** From `gh api`: attempt 1 (22:29Z on 2026-12-21) failed parts 3 and 5. Attempt 2 was started by `nousclawds4` at 02:51:22Z on 2026-12-22 and reran only those two parts. Part 3 passed, with L2 `ok` and `mcp-server-http: 61 passed`. Part 5 failed on CF18, as it had in attempt 1. GitHub names only the shared account, so "the side session fixing L2 did not start it" can't be checked there; it repeats the ledger row's account. |
| **4,** no byte ceiling | AC2's new bullet (story `:39`); `OVERSIZED_BODY_DRAIN_BYTES` and the count (`limits.js:56–104`); the seam, coverage row and mutation row (test plan `:12–15`, `:29`, `:49`); L7 (`test/mcp-server-http.test.js:2335–2401`) | **Yes, but L7 misses two cases (R2-N1, R2-N3).** The constant is 8 MiB, the same as `REFUSED_BODY_DRAIN_BYTES` (`src/operations/http.js:27`). Story #131 exists: `stories/graph-operations-first-slice/131-instance-drains-refused-upload-body.md`. The README, the §15 entry and the epic now say "10 s or 8 MiB", which matches the code. |

### Finding 4 in detail

**What L7 catches.** I ran five mutants of `limits.js` against the committed suite (`review2/mutants.sh`):

| Mutant | Result |
|---|---|
| M1: the ceiling one byte low (`drained >= drainBytes`) | L7 fails on its first block. The 8 MiB body reached the adapter with `complete` false and `bytesRead` 8,388,839 (63 passed, 1 failed). |
| M2: no ceiling (the check removed, the constant kept), the case in the test plan's row `:49` | L7 fails: `complete` true, `bytesRead` 20,971,623, so all 20 MiB were read (63 passed, 1 failed). The row holds. |
| M3: the ceiling 512 KiB high | **Passes,** 64 of 64 (R2-N3). |
| M4: the `settled` guard removed | **Passes,** 64 of 64, twice. Its first run crashed instead, on R2-B1, which doesn't involve the guard. |
| M5: the ceiling calls `next` on every chunk past it | The suite process dies when the adapter's second call throws `ERR_HTTP_HEADERS_SENT` and nothing catches it. The gate would count that as a FAIL, but no assertion catches it. |

So L7 catches a wrong constant, a ceiling that is low by any amount, one that is never enforced, and one that hands the request on with every chunk. It misses a ceiling up to about 0.9 MiB too high, and a missing guard.

**The guard now matters on a path no test takes.** `review2/probe-ceiling.mjs` sends a body of 8 MiB + 64 KiB, whole, on a raw socket, 20 times:
- **The committed helper:** the request reaches the adapter once every time. Then `end` fires. The 413 arrived all 20 times, with no client error.
- **The same code without `if (settled) return;`:** the adapter ran twice in 19 of 20, once at the ceiling and again at `end`. The second call threw `ERR_HTTP_HEADERS_SENT`.
- **In the real server,** that call is `void nodeHandler(req, res)` (`clients/mcp/src/http.js:165`), so the rejection would go unhandled. By default Node 22 ends the process on that, and nothing under `clients/mcp/src` or `bin` installs a handler. I worked this out from the code; I didn't run it against the spawned server.
- **L7's 20 MiB request never reaches `end`,** so L7 can't see this (R2-N1).

**What happens past the ceiling.** The same probe sent 20 requests declaring 20 MiB, each written as fast as the socket took it, on loopback:
- **The committed helper:**
  - It handed each request on with 8.007 to 8.063 MiB read: 8 MiB plus at most one 64 KiB read.
  - The socket closed 0 to 5 ms later. Until then the stream kept flowing, and the server read another 0 to 1,856 KiB (median about 0.7 MiB), up to 9.85 MiB in all.
  - The 413 reached the client in 4 of 20. Every one of the 20 connections ended in a reset at the client (12 `EPIPE`, 8 `ECONNRESET`), those 4 after the 413 had arrived. AC2 accepts that ("as at the time bound").
- **A copy that pauses first at the ceiling,** as the instance does: at most 64 KiB more was read, the close came as soon, and the 413 arrived just as often (4 of 20).

**How it compares with the instance's drain** (`src/operations/http.js:78–159`, story `graph-operations-first-slice` #131):

| | The instance: `answerJson` and `drainRequestBody` | MCP: `drainOversizedBody` |
|---|---|---|
| Order | Writes its answer first, with `Connection: close`, holds back `res.end()`, then drains | Drains first. Then the adapter answers, and Node ends the socket once the 413 is flushed. The story's § Fix shape says why: the adapter's answer has `Connection: close`, and Node closes on it. |
| Bounds | 8 MiB, 2 s, with the timer `unref`'d | 8 MiB, 10 s, with the timer not `unref`'d, so `close()` can wait on it (round 1 noted this) |
| At a bound | `req.pause()` (`:103`, `:114`), then destroys the socket and the answer at once (`:152–154`) | Removes its own `data` listener, and nothing else. The stream keeps flowing (`limits.js:97` says so) until Node destroys the socket, just after the 413 has gone. |
| Bytes read past a bound | At most what is already in flight | Whatever arrives before the close: up to 1.8 MiB on loopback |
| Listens for | `req` data, end, close and error; socket end, close and error | `req` data, end and close. Round 1 checked that `close` covers an abort, and that with no `error` listener `IncomingMessage` emits none. |

Only the third and fourth rows bear on the amended AC (R2-N2).

**AC1 to AC3, as amended, still hold.**
- **AC1:** a 2 MB body is under the ceiling, so it is still drained whole. L5 passes.
- **AC2:** the time bound and the client-goes-away paths are unchanged, and L6 passes.
- **AC3:** the pass-through path attaches nothing before `next()`, so L6's check that `readableFlowing` is still null holds.
- **`req.resume()` is gone.** `req.on('data', …)` starts the flow in the same way.

### Quality gates
- [x] **The scoped gate on HEAD,** with the same 13 suites as the implementer's round-2 gate: round 1's 11, plus `gate-result-record` and `stack-free-npm-test`, which scan every test file.
  `20261222T040430Z-27179-9385 [s6-review-r2] started 2026-12-22T04:04:30.365Z on a6645de3+dirty — PASS, exit 0, 429 passed, 0 failed, 42 skipped, 13/13 suites`
  `safebin:` 0. `mcp-server-http` read 64 of 64. `+dirty` is the `clients/mcp/node_modules` link.
- [x] **The implementer's record** matches the story's `:105`: `20261222T035730Z-15515-9bc7 [s6-round2]`, PASS, 429 passed, 0 failed, 42 skipped, 13 suites. Its `git.commit` is `0d640fe88` with one dirty path. HEAD differs from that commit only in the story's evidence.
- [x] **The suite alone, four more times on HEAD,** with a preload that names any socket emitting `error` with no listener (`review2/reruns.sh`). Three runs passed 64 of 64, and **one crashed** (R2-B1).
- [x] **Records:** the worktree's `tmp/mcp-l2/` holds every log the story cites, `scoped-gate-round2.log` included. Its README lists round 1's scripts but not the gate logs or the efficiency-core runs. Git ignores the folder, so this is outside the diff.
- [x] _`npm run test:playwright`: not applicable, since nothing changes in the browser or UI._
- [ ] _Lint, typecheck and build: not configured._

### Findings (round 2)

#### Blocking

1. **R2-B1 — L6's last block can kill the suite process.** `test/mcp-server-http.test.js:2310–2319` sends the GET and the HEAD, each declaring a 2 MiB body, with `http.request` on Node's global agent. On Node 22 that agent keeps connections open for reuse (`http.globalAgent.keepAlive` is `true`). Then `:2330` closes the server at once.
   - **It happened twice here.** In 2 of the 11 suite runs that got past L6, the process died as L7 began, with "Unhandled 'error' event … write EPIPE". I leave out M5, which died of its own double call.
     - One run was on the committed code (`review2/rerun-committed-1.log`).
     - The other was M4's first run, with the same stack. M4's edit touches neither L6 nor anything L7 does.
   - **The preload named the socket.** It is a client socket whose request is the finished `GET /mcp`. Its listeners are `close`, `end`, `free`, `timeout` and `agentRemove`, with no `error`.
   - **Node flags this gap in its own source.** In Node 22.23.1, `_http_client`'s `responseKeepAlive` says "Between here and emitFreeNT the socket has no 'error' handler". The agent's `free` handler says an `error` already scheduled "has no handler and could cause unhandled exception".
   - **It happens without L7 and without the ceiling.** `review2/probe-l6get.mjs` runs L6's last block alone against the committed helper. It left an unlistened `EPIPE` in 3 of 60 loops, and in 1 of 40 with L7's steps run straight after.
   - **It comes from round 1's code.** The GET and HEAD go straight to the adapter, so the block is round 1's code (`06cda3399`). Neither round 1's runs nor the implementer's happened to hit it.
   - **CI hasn't seen it yet.** L6 has never run on CI, because no pull request is open. A crash there would be a red gate that OPERATIONS §15 forbids running again: the very cost this story exists to remove.
   - **Two variants I tried in a scratchpad copy of the block, not in the repo:**
     - `agent: false` doesn't fix it. It sends `Connection: close`, so the server closes the connection after answering the GET without reading its body, and the GET itself was reset (`write ECONNRESET`) on the first loop.
     - An `error` listener on each request's socket (`r.on('socket', …)`) left nothing unlistened in 120 loops, and every answer was still 200.
   - **Asked change:** make L6's GET and HEAD unable to leave an unhandled socket `error` in the test process. Show it with a loop of the block that comes out clean over a hundred or so runs, and record that in the test plan.

#### Non-blocking

1. **R2-N1 — No test covers the one path where the new code needs the `settled` guard, and the test plan says the guard doesn't matter.** Test plan `:55`: "A build with no guard against a second call … behaves correctly."
   - That stopped being true with the ceiling. A body just over 8 MiB, sent whole, is handed on at the ceiling and then again at `end`.
   - Without the guard, the adapter ran twice in 19 of 20 (above). In the real server the second call would be an unhandled rejection.
   - M4 passes the suite.
   - Optional: an L7 block with such a body, checking for one call after `end`, and a corrected `:55`.
2. **R2-N2 — AC2's new bullet promises more than the code does.** Story `:39`: "it reads at most 8 MiB … Past 8 MiB the server stops reading".
   - The helper stops *counting*. The stream keeps flowing until Node closes the socket after the 413. On loopback that read up to 1.8 MiB more, 9.85 MiB in all.
   - L7's message at `test/mcp-server-http.test.js:2395`, "the server must stop reading just past 8 MiB", checks `bytesRead` when the request is handed on, not at the close.
   - The instance pauses (`src/operations/http.js:103`, `:114`).
   - Nothing is amplified: the extra lasts only the few milliseconds before the close, and the sender pays for every byte.
   - Optional: say "stops counting, and throws away whatever still arrives until the connection closes". Or pause at the ceiling to match the instance: a copy that paused read at most 64 KiB more, and delivered the 413 just as often.
3. **R2-N3 — L7's upper bound leaves about 0.9 MiB of slack.**
   - `test/mcp-server-http.test.js:2394` accepts `bytesRead` up to 9 MiB when the request is handed on. Across my 20 requests it was at most 8.063 MiB: 8 MiB, one 64 KiB read and the head.
   - So M3, a ceiling of 8.5 MiB, passes. A ceiling set low is caught exactly (M1).
   - Optional: a bound of 8 MiB + 128 KiB.
4. **R2-N4 — The test plan still says two tests.** `:22` says "Both tests are in …", but there are now three: L5, L6 and L7. `:62` gives how long L5 and L6 take, but not L7. Optional: update both.
5. **R2-N5 — "status line" should be "head".** Ledger row `:14`. Undici keeps the answer on `ECONNRESET` once `parser.statusCode` is set, and that happens in `onHeadersComplete`, after the headers as well. The wording is mine, from round 1. The 413's head nearly always arrives in one piece, so the claim holds in practice. Optional: "only if it had already read the 413's head".

#### Harness friction
1. None.

### Verdict (round 2)
**CHANGES_REQUESTED**

All four round-1 findings are fixed, and their new claims check out, apart from one word in finding 1's sentence (R2-N5). The byte ceiling works as built. L7 catches a ceiling that is set low, one that is missing, and one that hands the request on with every chunk, and the scoped gate passes.

But L6's last block, which round 1 passed, can crash the suite process with an unhandled `EPIPE` on a keep-alive socket. It happened in 2 of 11 suite runs here, and in 3 of 60 loops of the block alone. On CI that would be a new flake, in a story written to remove one (R2-B1).

The non-blocking findings are one untested path through the guard, a test-plan sentence that is now wrong, and some wording.

**The story's status.** Round 1 set the story to `Done`. This commit writes only this review file, so the story still says `Done`. With a blocking finding open, the ticks in round 1's on-pass checklist no longer hold for the story as it stands, and setting it back is for the main session.

---

## Round 3

**Date:** 2026-12-22
**Diff:** `git diff 31f2332ca..HEAD` (HEAD `d21d45617`), four commits on top of round 2's review:
- the failing checks, with AC2's new bullet, the test plan's seam, coverage rows and builds, and one phrase of this file, `18a91f5f9`;
- the pause, `ad04997c5`;
- R2-N4 and R2-N5 in the test plan and the ledger row, `be01b2f81`;
- the story's evidence, `d21d45617`.

The whole change is still `git diff 3a0772b46..HEAD`. The test came first: `18a91f5f9` touches nothing under `clients/`, `ad04997c5` touches only `clients/mcp/src/oauth/limits.js`, and nothing under `test/` or `clients/` changes after it.

**The edit to this file.** `18a91f5f9` changes one line, in round 2's closing paragraph (`:295`). "round 1's `## On PASS` ticks" became "the ticks in round 1's on-pass checklist". `git diff 31f2332ca..HEAD` on this file shows that line and nothing else. I ran `scripts/lib/review-verdict.awk` on both versions: the old wording read as PASS, the new as CR.

My scripts and logs are in the session scratchpad's `review3/` folder. Every run of a suite, a probe or the gate went through the safe wrapper, and each log has 0 `safebin:` lines. One `node -e` ran outside the wrapper: it parsed the implementer's gate record, a JSON file, and did nothing else.

Some builds edited `clients/mcp/src/oauth/limits.js` in the worktree. After each one, the script copied HEAD's file back from a scratch copy (`review3/limits.head.js`), with `git checkout --` in an exit trap as a backstop. At the end `git diff --quiet HEAD -- clients/mcp/src/oauth/limits.js` held. Before I wrote this section, `git status --short` showed only `clients/mcp/node_modules`.

### Round 2's findings, checked

| Round 2 | The line that now addresses it | Holds |
|---|---|---|
| **R2-B1,** L6's GET and HEAD can leave an unhandled socket `error` | `test/mcp-server-http.test.js:2316`, `:2324`: `r.on('socket', (s) => s.on('error', () => {}))` on each; test plan `:33`, `:67` | **Yes.** My loop is round 2's own probe with the committed line added (`review3/probe-l6get-committed.mjs`). Without the line, it left 12 unlistened `EPIPE` in 200 loops of the block, so the race still happens here. With it, there were 0 in 200, and 0 in 100 with L7's steps straight after. Then the suite alone ran five times with round 2's preload, which names any socket `error` that has no listener: 64 of 64 each time, 0 unlistened, 0 unhandled. The listener costs the block nothing. Node's client keeps its own socket `error` handler while a request is on the socket, so an error before the answer still rejects. The no-op covers only the keep-alive gap round 2 found. The implementer's loop agrees (`tmp/mcp-l2/l6-get-head-loop.log`: 0 against 12, in 120 loops). |
| **R2-N1,** no test of the path where the guard matters; test plan `:55` wrong | L7's last block (`:2416–2426`): 8 MiB + 64 KiB sent whole, then one call 300 ms after its connection closed; AC2's new bullet (story `:40`); test plan `:30`, `:63–65`, `:69` | **Yes.** The fix took the pause route, so the body no longer ends after hand-on, and the guard is now a second line. In my probe (`review3/probe-r3.mjs`, 20 each), a just-over body reached the adapter once with the committed helper, and once with a copy that has no guard. `end` never fired. With the pause and close checks taken out, the new block fails on a build with neither guard nor pause, by crashing the process (`tmp/mcp-l2/mutant-noguard-nopause-justover.log`); with them in, those checks catch that build first. The guard still has no test of its own, and the test plan says so (`:64`). Round 1's wrong sentence is gone, and `:69` replaces it. "A paused stream never emits `end`" (test plan `:64`, story `:113`, `limits.js:74`) holds for this helper as wired; see "The pause itself". |
| **R2-N2,** AC2 promises "stops reading", but the code read on until the close | `limits.js:99`, `if (atLimit) req.pause();` before `next()`, at the ceiling (`:92`) and at the time bound (`:102`); AC2's new bullet (story `:40`); `flowing === false` checks in L6 (`:2288`) and L7 (`:2410`); bytes at the close at most 8 MiB + 256 KiB (`:2412`) | **Yes.** This is what the instance's drain does (`src/operations/http.js:103`, `:114`). In 20 floods of 20 MiB (probe), the request was handed on at 8.007 to 8.062 MiB read. The socket closed at 8.070 to 8.125 MiB, one 64 KiB read later. Round 2 saw up to 1.8 MiB more with the stream left flowing. The 413 arrived in 4 of 20, as with round 2's paused copy. |
| **R2-N3,** L7's upper bound was 9 MiB | `:2408`: 8 MiB + 128 KiB at hand-on | **Yes.** A ceiling 512 KiB too high now fails (`tmp/mcp-l2/mutants-r2.log`: 8,945,663 bytes at hand-on). A socket read here is at most 64 KiB, so the bound leaves one read of margin over the worst case. |
| **R2-N4,** "both tests", and no time given for L7 | Test plan `:23`, "The three tests, L5, L6 and L7"; `:76`, L7 "under 2 s" | **Yes.** I didn't time L7 on its own: the suite's runner prints no per-test times. |
| **R2-N5,** "status line" should be "head" | Ledger row `:14`: "only if it had already read the 413's head" | **Yes.** |

### The pause itself

- **Against the instance's drain.** Both pause the request at either bound before going on, so nothing more is consumed. The two differ in what they leave attached:
  - the instance removes all of its listeners, and listens on the socket as well;
  - the MCP helper removes only its `data` listener, and leaves its two `once` listeners for `end` and `close`, which do nothing once settled.

  The other differences round 2 tabled are unchanged and aren't part of the ACs: answer first or drain first, and whether the timer is `unref`'d.
- **The adapter doesn't touch the body.** In `@modelcontextprotocol/node` 2.1.3, `toWebRequest` throws `RequestBodyTooLargeError` at `index.mjs:415`, before its read loop. The 413 path writes the answer and ends it, and never reads, resumes or destroys `req`. Its only listener is `res.on('close')`. Node's own `resOnFinish` dumps only a request nobody has read, and this one has been read, so nothing resumes it.
- **What a paused request leaves behind.** `review3/probe-r3.mjs` ran 20 requests on the defaults for each of three cases: at the ceiling (a 20 MiB flood), at the time bound (`ms: 300`, a stall after 64 KiB), and a body of 8 MiB + 64 KiB sent whole. In every one:
  - the request reached `next` once, with `readableFlowing` false;
  - it never emitted `end`;
  - it never emitted `close` and was never destroyed. The server takes a request off its list of open ones when the response finishes, so the server's abort on socket close doesn't reach it;
  - after the socket closed, the only listeners left on it were the helper's `end` and `close`, Node's own `clearIncoming` on `end`, and the probe's own. None was on `data`;
  - `server.close()`, with no `closeAllConnections()`, returned in 0 to 1 ms;
  - no error went unhandled.
- **The request is still collected.** `review3/probe-gc.mjs` ran under `--expose-gc`, wired as `http.js` wires the helper, through an `AsyncLocalStorage` run. It sent 10 requests at the ceiling, 10 at the time bound and 10 whole, then forced GC. All 30 request objects were finalized, and no connection was left open.
- **"A paused stream never emits `end`."** That isn't true of every stream (`review3/probe-end-after-pause.mjs`):
  - **Case 1, a plain `Readable`:** if its last chunk and EOF are both buffered when it is read, it emits `end` even after a pause in that chunk's `data` event.
  - **Case 3, an HTTP request** (the whole body in one write): the request was neither `complete` nor `ended` at its `data` event. Its EOF came later and found the stream paused, so `end` never fired.

  On the defaults the ceiling can only be crossed more than 8 MiB in, long after the first read, so the crossing chunk never arrives buffered with EOF. The claim holds where it's used, and the guard stays as the second line. No finding.
- **"Nothing more is read"** (`limits.js:73`, test plan `:16`) is true to within one socket read. After the pause, Node fills the request's buffer before it stops the socket: one 64 KiB read in every flood above. L7's bound at the close allows for that.
- **Margins of the new checks.** None of them adds a timing race:
  - `flowing === false` doesn't depend on timing at all.
  - At hand-on the overshoot is under one 64 KiB read, against a bound of two.
  - At the close the most seen in 20 floods was 8 MiB + 127.5 KiB, against 8 MiB + 256 KiB.
  - The just-over block waits for the server's close, then 300 ms.

### What the checks catch

The implementer's builds (`tmp/mcp-l2/mutants-r2.js`) ran at 23:35. They used a working-tree `limits.js` byte-identical to `ad04997c5`'s (`cmp` against the session's `limits.good.js`), in a cut-down copy of the suite that wasn't kept. Mine ran against the whole committed suite (`review3/runs.sh`, `review3/prefix.sh`), once each:

| Build | Result |
|---|---|
| Round 2's helper (`limits.js` at `31f2332ca`) | L6 and L7 fail, "got flowing true" (62 passed, 2 failed). These are the same two failures as in the test plan's verification (`:113–122`). |
| No pause at the time bound only | L6 fails on `flowing` (63 passed, 1 failed). |
| No pause at the ceiling only | L7 fails on `flowing` (63 passed, 1 failed). |
| Pause, then `req.resume()` straight after `next()` returns | **L7 fails:** 9,649,707 bytes read at the close (63 passed, 1 failed). See R3-N2. |
| Pause, then `req.resume()` in a `setImmediate`, the implementer's build | Passes, 64 of 64, as the test plan's `:65` says. |

So each limit's pause has a check of its own, and the bytes at the close catch a pause undone at once. They don't catch a pause undone one turn later, and the test plan says so.

### Quality gates

- [x] **The scoped gate on HEAD,** with the same 13 suites as the implementer's round-3 gate: round 1's 11, plus `gate-result-record` and `stack-free-npm-test`.
  `20261222T044906Z-94752-d76a [s6-review-r3] started 2026-12-22T04:49:06.465Z on d21d4561+dirty — PASS, exit 0, 429 passed, 0 failed, 42 skipped, 13/13 suites`
  - `safebin:` 0, and `mcp-server-http` read 64 of 64.
  - `+dirty` is one path, the `clients/mcp/node_modules` link.
  - The 42 skips are `llms-txt`'s 16, `information-for-agents`' 25 and `stack-free-npm-test`'s 1.
- [x] **The implementer's record** matches the story's `:118`: `20261222T043840Z-31009-6572 [s6-round3-impl] … on be01b2f8+dirty — PASS, exit 0, 429 passed, 0 failed, 42 skipped, 13/13 suites`, with one dirty path. HEAD differs from `be01b2f81` only in the story's evidence: `d21d45617` touches only the story.
- [x] **The suite alone, five times on HEAD,** with round 2's preload: 64 of 64 each time, exit 0, with 0 unlistened socket errors and nothing unhandled (`review3/suite-{1..5}.log`). Round 2 saw a crash in 1 of 4 such runs on the code before the fix.
- [x] **Records:** `tmp/mcp-l2/` holds every file the story and test plan cite for round 3:
  - `mutants-r2.js` and its three logs;
  - `mutant-noguard-nopause-justover.log`;
  - `l6-get-head-loop.mjs` and its `.log`;
  - the six suite logs, with `round2-suite-summary.txt`;
  - `scoped-gate-round3-impl.log`.

  The cut-down copy of the suite that the builds ran in isn't there. Git ignores the folder, so this is outside the diff.
- [x] _`npm run test:playwright`: not applicable, since nothing changes in the browser or UI._
- [ ] _Lint, typecheck and build: not configured._

### Findings (round 3)

#### Blocking

None.

#### Non-blocking

1. **R3-N1 — The test plan's range for the no-pause build is in the wrong unit, and takes in another build's runs.** Test plan `:60`: "8.9 to 10.2 MiB in 3 of 3 runs (`mutants-r2-noflag.log`)".
   - The no-pause build's three runs read 9,412,087, 10,217,583 and 9,002,435 bytes at the close. That is 8.6 to 9.7 MiB, or 9.0 to 10.2 MB.
   - "8.9 to 10.2" is the range of all six runs in that log, in decimal MB. Three of them are the no-guard-no-pause build's (8,879,711 to 10,217,583 bytes in all).
   - Every one is over L7's bound of 8,650,752 bytes (8 MiB + 256 KiB), so the row's conclusion holds.
   - Optional: "8.6 to 9.7 MiB".
2. **R3-N2 — "Resume straight after handing on" names a build the checks do catch.** Test plan `:65`: "Pause, then resume straight after handing on | Passes, 3 of 3 … Not caught."
   - The build that was tried (`tmp/mcp-l2/mutants-r2.js`, `pause-then-resume`) resumes in a `setImmediate`, a turn after handing on. I ran it again, and it passes, as the row says.
   - A resume straight after `next()` returns fails L7, with 9,649,707 bytes read at the close.
   - Optional: "Pause, then resume a turn later (`setImmediate`)", and a note that a resume straight after is caught.

#### Harness friction

1. None.

### Verdict (round 3)

**PASS**

R2-B1 is fixed. With the listener, L6's GET and HEAD left no unhandled socket error in 300 loops here, against 12 in 200 without it. The suite passed five times in a row with nothing unhandled, and the scoped gate passes.

The pause matches the instance's drain. A paused request reaches the adapter once, and is never ended or destroyed. Nothing holds it, though: the server closes at once, and the request is collected. Each of round 2's five non-blocking findings is addressed, and each fix checks out. What's left is two slips in the test plan's table of builds, one of numbers and one of wording.

The story's status: it says `In Progress`. With this verdict it goes back to `Done`. That is for the session that commits this review, in the same commit; this round writes only this file. Completion detection is for that session too, in the chat.

### Round 3 findings, checked

**Date:** 2026-12-22. **Commit:** `f2720dff0`, one doc commit on top of round 3's review (`fcc1e1388`). This check covers only that commit. I ran no gate, because the commit touches no code and no test.

- **Scope.** `git show --numstat f2720dff0` shows one file, the test plan, with 3 lines added and 2 removed. A word diff against `fcc1e1388` shows the two corrected rows, the new row under them, and nothing else. Nowhere else in the story's folder or in `OPEN.md` is the old range or the old wording quoted.
- **R3-N1, test plan `:60`: holds.** `tmp/mcp-l2/mutants-r2-noflag.log` has three `== no-pause` runs (`:3`, `:11`, `:19`). They read 9,412,087, 10,217,583 and 9,002,435 bytes at the close. At 1,048,576 bytes to the MiB, that is 8.976, 9.744 and 8.585 MiB, so the range is 8.6 to 9.7 MiB, as the row now says. Each run is over L7's bound of 8,650,752 bytes. The row's note is right too: all six runs in the log span 8,879,711 to 10,217,583 bytes, which is 8.9 to 10.2 in decimal MB.
- **R3-N2, test plan `:65–66`: holds.**
  - Row `:65` now names the build that was actually run: `mutants-r2.js`'s `pause-then-resume`, which adds `setImmediate(() => req.resume())` after `next()`. Its three runs in `mutants-r2-noflag.log` all pass, so "Passes, 3 of 3" holds. So did its run in `mutants-r2.log` and my run in round 3 (`review3/mutant-setimmediate-resume.log`, 64 of 64).
  - The new row `:66` is round 3's `sync-resume` build. It calls `req.resume()` straight after `next()` returns, in the same call. Its one run failed L7 with 9,649,707 bytes read at the close, 63 passed and 1 failed (`review3/runs.out:7–9`, `review3/mutant-sync-resume.log:35`). The row says review round 3 tried it and `mutants-r2.js` didn't, which is right.

**PASS**
