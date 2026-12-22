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
