# Story 6: A body over the cap always gets its 413, never a reset

**Status:** Approved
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

- [ ] **AC1 — The 413 arrives, every time.**
  - **Given** the HTTP server, with the caps unchanged,
  - **when** a client posts a body declared at 2 MB to `/mcp` 40 times in a row, and once to an OAuth route,
  - **then** every one of them gets 413, and none ends in "fetch failed".
  - Today 40 in a row fail this with near certainty: 9 of 60 failed against the suite's server.
- [ ] **AC2 — The wait is bounded.**
  - **Given** a request that declares a body over the cap,
  - **when** its body hasn't all arrived 10 s after the request did, because the client stalls or is still sending,
  - **then** the server answers 413 and closes the connection anyway, as it does today. Declaring a large body can't hold a connection open past 10 s.
  - **And** when the client goes away before then, nothing more is done for that request.
- [ ] **AC3 — Nothing else changes.**
  - The caps stay 16 KiB on the OAuth routes and 1 MiB everywhere else. L2's checks on the three OAuth routes still pass.
  - The 413 is the adapter's own answer, with its body and headers unchanged.
  - A body declared at or under the cap, and every GET and HEAD, goes to the adapter at once, as today: nothing waits or reads it first.
  - The whole `mcp-server-http` suite passes.

## Concepts touched

None. This is the MCP client's HTTP transport, in `clients/mcp/`. No concept-graph data changes.

## Fix shape

**Read the rest of an over-cap body, and throw it away, before the adapter answers.** Once the body has all arrived, the adapter's 413 and its close leave nothing still in flight, so there is nothing to reset. This is what RFC 9112 §9.6 asks of a server that closes a connection after its answer.

- **Where.** In `clients/mcp/src/http.js`, in front of `toNodeHandler`, for any request whose declared `Content-Length` is over `MAX_MCP_BODY_BYTES`, on any method but GET and HEAD. That is exactly the test the adapter uses to refuse a body unread.
- **Bounded.** The read stops after 10 s, and then the adapter answers as it does today. Node's own limit on a whole request is 300 s. 10 s carries a 2 MB body over a link of about 1.6 Mbit/s.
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
- Review: (filled in after Review)
