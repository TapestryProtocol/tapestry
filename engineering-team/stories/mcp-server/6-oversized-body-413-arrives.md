# Story 6: A body over the cap always gets its 413, never a reset

**Status:** Done
**Created:** 2026-12-22
**Type:** Bug
**Strictness:** Standard. Architecture skipped as obvious; see § Fix shape.

## Background

Story #3 caps every POST body in HTTP mode: 16 KiB on the OAuth routes and 1 MiB on `/mcp` (ADR `mcp-server/0003` Decision 7). A body over the cap is refused with 413. L2 in `test/mcp-server-http.test.js` checks one post of each kind.

**L2 failed on CI on 2026-12-21**, in run 50914815344, part 3, on PR #564, a docs-only pull request. The 2 MB post to `/mcp` ended in "fetch failed", not 413. Ledger row `2026-12-22-mcp-http-oversized-body-reset` has the evidence. In short:
- **The 413 goes out before the body has been read.** The MCP SDK's adapter (`toNodeHandler`) refuses a body whose declared length is over 1 MiB without reading any of it. It answers 413 with `Connection: close`.
- **Node then closes the connection at once, while the client is still sending.** The client's next bytes land on a closed socket, so the server's TCP stack resets the connection. The reset can wipe out the 413 at the client before the client reads it.
- **It is a race, and it reproduces here.** Against the suite's own server, 9 of 60 two-MB posts in a row failed this way. One post passes about 85% of the time, which is why L2 passes here and fails now and then on CI.
- **The OAuth routes are not affected.** Their bodies are under 1 MiB, so the adapter reads all of them before the router answers.

**Who it hurts:**
- **Anyone using HTTP mode from a client that sends too much.** They should get a plain 413 that says the body is too large. Sometimes they get a broken connection instead, which looks like a network fault.
- **Everyone whose pull request runs the gate.** A red L2 on any change, markdown included, says nothing about that change.
- **The owner.** OPERATIONS.md §15 forbids running a failed check again, so each hit costs the owner a decision. PR #564 is held for it now.

## User-facing description

As someone whose MCP client sends a request body over the server's cap, I want to get the 413 every time, so that I learn the body was too large and not that the connection broke.

## Acceptance criteria

- [x] **AC1 — The 413 arrives, every time.**
  - **Given** the HTTP server, with the caps unchanged,
  - **when** a client posts a body declared at 2 MB to `/mcp` 40 times in a row, and once to an OAuth route,
  - **then** every one of them gets 413, and none ends in "fetch failed".
  - Today 40 in a row fail this with near certainty: 9 of 60 failed against the suite's server.
- [x] **AC2 — The wait is bounded.**
  - **Given** a request that declares a body over the cap,
  - **when** its body hasn't all arrived 10 s after the request did, because the client stalls or is still sending,
  - **then** the server answers 413 and closes the connection anyway, as it does today. Declaring a large body can't hold a connection open past 10 s.
  - **And** when the client goes away before then, nothing more is done for that request.
  - **And it reads at most 8 MiB of such a body.** Past 8 MiB the server stops reading, answers 413 and closes the connection at once, as at the time bound. A body of exactly 8 MiB is still read whole. This is the ceiling the instance's own operations server uses for the same job (`src/operations/http.js`, story `graph-operations-first-slice` #131). *(Added at review round 1, finding 4, at the owner's choice on 2026-12-22.)*
  - **And at either limit, 10 s or 8 MiB, it stops reading there.** It pauses the request before the adapter has it, as the instance's drain does, rather than reading on and throwing away whatever arrives until the connection closes. However the body ends, the adapter has the request once. *(Added at review round 2, R2-N1 and R2-N2, at the owner's choice on 2026-12-22.)*
- [x] **AC3 — Nothing else changes.**
  - The caps stay 16 KiB on the OAuth routes and 1 MiB everywhere else. L2's checks on the three OAuth routes still pass.
  - The 413 is the adapter's own answer, with its body and headers unchanged.
  - A body declared at or under the cap, and every GET and HEAD, goes to the adapter at once, as today: nothing waits or reads it first.
  - The whole `mcp-server-http` suite passes.

## Concepts touched

None. This is the MCP client's HTTP transport, in `clients/mcp/`. No concept-graph data changes.

## Fix shape

**Read the rest of an over-cap body, and throw it away, before the adapter answers.** Once the body has all arrived, the adapter's 413 and its close leave nothing still in flight, so there is nothing to reset. This is what RFC 9112 §9.6 asks of a server that closes a connection after its answer.

- **Where.** In `clients/mcp/src/http.js`, in front of `toNodeHandler`, for any request whose declared `Content-Length` is over `MAX_MCP_BODY_BYTES`, on any method but GET and HEAD. That is exactly the test the adapter uses to refuse a body unread.
- **Bounded.** The read stops after 10 s, and then the adapter answers as it does today. Node's own limit on a whole request is 300 s. 10 s carries a 2 MB body over a link of about 1.6 Mbit/s. It also stops once more than 8 MiB has been thrown away, the instance's own ceiling (AC2, added at review round 1).
- **Tried.** It made 60 of 60 posts against the suite's server get 413, in an uncommitted trial that was then reverted.

**Why Architecture is skipped.** The cause is pinned, and this is the standard fix for it: a few lines, using only Node's public stream API, with the adapter, its answer and the caps left as they are. The other two shapes are worse:
- **Answer first, then keep reading.** Node closes the connection itself once the answer has `Connection: close`. Keeping it open means dropping that header from the adapter's answer, or reaching into Node's internals.
- **Read every body before the adapter does.** That rebuilds the adapter's request handling, for every request, to cover a case no client sends.

## Out of scope

- **A body over the cap sent chunked, with no `Content-Length`.** It loses its 413 the same way, more often, and this fix doesn't reach it. No suite or SDK client sends one. Ledger row `2026-12-22-mcp-http-chunked-oversized-body-reset`.
- **Changing either cap.**
- **Answering 413 to `Expect: 100-continue`** in place of Node's automatic `100 Continue`.
- **A retry in the test, or loosening L2.**
- **Changing the SDK.**

## Open questions

- None. The bound, 10 s, was approved with the story on 2026-12-22.

## Linked artifacts

- ADR: none. Architecture skipped as obvious; ADR `mcp-server/0003` Decision 7's caps are unchanged.
- Ledger: `2026-12-22-mcp-http-oversized-body-reset` (this bug), `2026-12-22-mcp-http-chunked-oversized-body-reset` (the case left out).
- Test plan: `engineering-team/stories/mcp-server/6-oversized-body-413-arrives.test-plan.md`
- Review: `engineering-team/reviews/mcp-server/6-oversized-body-413-arrives.md`

## Evidence

### Implementation (2026-12-22)

The fix is the implementation commit `7a8a82001`, on the failing tests' `06cda3399`. In `clients/mcp/` it changes `src/oauth/limits.js` (`OVERSIZED_BODY_DRAIN_MS` and `drainOversizedBody`, as the test plan names them), `src/http.js` (one call in front of `toNodeHandler`, and the header comment) and the README's limits paragraph. It changes nothing in `test/`. Outside `clients/mcp/`, OPERATIONS.md §15's list of flakes found gains L2, and the ledger row notes the run's second attempt.

Every run below went through a safe wrapper: `curl` and `docker` stubbed first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, `TAPESTRY_CONTAINER` unset, and Node 22.23.1, as on CI. None ran the full `npm test`. Logs and scripts are in the worktree's `tmp/mcp-l2/`, which git ignores.

- **The suite alone:** 63 of 63, against 61 passed with L5 and L6 failing before the change (`red-full.log`).
- **AC1:** L5's 40 posts to `/mcp` and its post to `/oauth/token` each got 413, in every run here.
- **AC2:** L6's stalled request reached the adapter once the 300 ms bound passed, and its 413 came back before the connection closed. Its abandoned request never reached the adapter. `OVERSIZED_BODY_DRAIN_MS` is 10 000, and `http.js` passes no `ms`, so the default applies.
- **AC3:** L2 passes unchanged, L5 checks the 413 is the adapter's own, and L6 checks that a POST at the cap, a small POST, a chunked POST, a GET and a HEAD went to the adapter at once and unread.
- **The scoped gate,** through the checkout's own engine (the main checkout's `tmp/ste4/gate-entries.js`), on the implementation commit's tree. Its 10 suites: `mcp-server-http`; `mcp-server`, which reads the README; `ci-test-job`, `gate-side-by-side`, `llms-txt` and `information-for-agents`, which read OPERATIONS.md; and `harness-lint`, `session-start`, `ledger-row-ids` and `rollup-scanners`. Its record, `20261222T032024Z-25918-4d47 [s6-impl]`: **PASS**, 362 passed, 0 failed, 41 skipped, across 10 suites (`scoped-gate-impl.log`, `safebin:` 0).
- **A slow, busy machine:** L2, L5 and L6 alone, under `taskpolicy -c background` with eight busy loops at the same policy, so every efficiency core was busy (`tmp/mcp-l2/ecore-busy.sh`). Two rounds of five:
  - **Round 2:** 3 of 3 each time, in 9 to 10 s (`ecore-busy-{1..5}.log`, `ecore-busy-summary.txt`).
  - **Round 1:** 3 of 3 in its last two runs, in 28 and 16 s (`ecore-round1/`). Its first three runs, at 43, 32 and 37 s, stopped in the suite's setup before any test ran: the throwaway instance missed the suite's own 15 s start limit (`test/mcp-server-http.test.js:277`). This change doesn't touch that instance or the limit.
  - **So 7 runs reached the tests, and L5 got 287 answers to over-cap posts, every one a 413.**

### Review round 1 fixes (2026-12-22)

The owner chose to fix all four non-blocking findings before the PR.

- **Finding 4, the byte ceiling.** AC2 gained a ceiling of 8 MiB, at the owner's choice. The failing test came first (`42ca15756`): **L7** failed on the missing `OVERSIZED_BODY_DRAIN_BYTES`, and with only that constant added it failed again because the drain read all 20 MiB. The fix (`edd3ea395`) counts what the drain throws away, and hands the request on once more than 8 MiB has gone.
- **Findings 1 to 3** (`0d640fe88`): the ledger row's wording on what a reset does, and on how often CI loses the 413. OPERATIONS §15's list of runs run again on request now has four, run 50914815344's attempt 2 included. *(Staging then rewrote that list, with nine runs and who started each, and the merge in `e32329190` took its version. That list also records L2's second CI failure, on PR #570's run 50958823094, now in the ledger row.)*
- **The scoped gate** on `0d640fe88`: record `20261222T035730Z-15515-9bc7 [s6-round2]`, **PASS, 429 passed, 0 failed, 42 skipped across 13 suites**, with 0 `safebin:` lines. The suites are round 1's 11 (with `live-link-checks`) and the two that scan every test file, `gate-result-record` and `stack-free-npm-test`. `mcp-server-http` read 64 passed, 0 failed. Log: `tmp/mcp-l2/scoped-gate-round2.log`.

### Review round 2 fixes (2026-12-22)

The owner chose to fix the blocking finding and all five non-blocking ones before the PR.

- **The failing checks came first** (`18a91f5f9`). L6 and L7 failed because the drain didn't pause: `req.readableFlowing` was true when the adapter got the request.
- **The fix** (`ad04997c5`): at either limit the drain pauses the request before handing it on, as the instance's drain does (R2-N2). A paused stream never emits `end`, so the request can't be handed on twice (R2-N1).
- **R2-B1:** L6's GET and HEAD ignore errors on their own socket. Looped 120 times as committed, there were 0 uncaught errors, against 12 `EPIPE` in the control without the listener (`tmp/mcp-l2/l6-get-head-loop.log`).
- **R2-N3:** L7's bound at hand-on is 8 MiB + 128 KiB. A ceiling 512 KiB high now fails.
- **R2-N4 and R2-N5** (`be01b2f81`, with the coverage map in `18a91f5f9`): the test plan names L5 to L7 and L7's time, and lists round 2's builds. The ledger row says "head".
- **The whole suite, six times in a row** on `be01b2f81`: 64 passed, 0 failed each time, with no unhandled error and 0 `safebin:` lines (`tmp/mcp-l2/round2-suite-summary.txt`).
- **The scoped gate** on `be01b2f81`: record `20261222T043840Z-31009-6572 [s6-round3-impl]`, **PASS, 429 passed, 0 failed, 42 skipped across 13 suites**, with 0 `safebin:` lines. The suites are the same 13 as round 1's fixes.

### After merging `staging` (2026-12-22)

- **The scoped gate** on the merged tree (`2a38e6981`, after the merge `e32329190`): record `20261222T051833Z-40907-a324 [s6-merged]`, **PASS, 429 passed, 0 failed, 42 skipped across 13 suites**, with 0 `safebin:` lines (`tmp/mcp-l2/scoped-gate-merged.log`).
