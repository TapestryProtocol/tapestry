# L2 in the MCP server's HTTP suite failed CI with "fetch failed" on a docs-only pull request: the server answers a body over the 1 MiB cap before reading it, closes the connection, and the reset that follows can wipe out its own 413

**Id:** 2026-12-22-mcp-http-oversized-body-reset
**Type:** bug
**Opened:** 2026-12-22 (PR #564's CI run 50914815344; the side session fixing it, story `mcp-server` #6)
**Status:** OPEN
**Done:** —

**What was seen.** `test/mcp-server-http.test.js` L2 ("every POST body is capped: 16 KiB on the OAuth routes, 1 MiB on /mcp (H2)") failed `stack-free-part (3)` of run 50914815344, attempt 1 (job 157168475014), at 22:36:27Z on 2026-12-21. The suite read 60 passed and 1 failed. The failing line was 2161, the 2 MB post to `/mcp`: `TypeError: fetch failed`, thrown by Node's own fetch. The three 20 KB posts to the OAuth routes before it had passed. PR #564 is a docs-only ADR pull request that touches no MCP code, and the suite passes when run once here. Per OPERATIONS.md §15 the run was not run again from this session. Parts 3 and 5 were run again as attempt 2 at 02:51Z on 2026-12-22, from the agents' account, `nousclawds4`, by the session that had started #564's, at the owner's word to it (OPERATIONS.md §15's list of runs run again). In attempt 2 L2 passed and part 3 was green (`mcp-server-http` 61 passed), while part 5 failed again, on `cli-files-agent-through-cli` CF18, a separate flake.

**It failed CI a second time.** PR #570's run 50958823094, attempt 1 (job 157316026749), on 2026-12-22: `stack-free-part (3)` read 60 passed and 1 failed, L2, with the same `TypeError: fetch failed`. Its second attempt, started at 03:14Z, passed (OPERATIONS.md §15).

**The cause: the 413 goes out before the body has been read, and the close that follows resets the connection.**
- **Who answers.** Every request goes through the MCP SDK's `toNodeHandler` (`@modelcontextprotocol/node` 2.1.3), which `clients/mcp/src/http.js` sets up with `maxRequestBodySize: MAX_MCP_BODY_BYTES` (1 MiB). For a request whose declared `Content-Length` is over that, the adapter throws `RequestBodyTooLargeError` before it reads a byte of the body. It then answers 413 with `connection: close`.
- **What Node does next.** With `Connection: close` on the answer, Node's HTTP server closes the socket as soon as the answer is flushed. The client is still sending its 2 MB at that point.
- **Why the 413 is lost.** The client's next bytes land on a socket that is already closed, so the server's TCP stack resets the connection. A reset can make the client's stack throw away what it has received but not yet read (RFC 9112 §9.6, which is also why a server should keep reading after its last answer before it closes). Node's fetch gives up on a write that hits the reset (`EPIPE`) whether or not the 413 has arrived. It keeps the answer on `ECONNRESET` only if it had already read the 413's head (review round 2, R2-N5). It reports both as "fetch failed". *(Reworded at review round 1, finding 1: an earlier draft said the reset always throws the 413 away.)*
- **Why only the `/mcp` post.** The OAuth routes refuse at 16 KiB, but a 20 KB body is under the adapter's 1 MiB. The adapter reads all of it before the router answers, so nothing is still in flight when that 413 goes out.
- **Why it is intermittent.** It is a race between the client reading the 413 and the reset arriving. How often CI loses it isn't known. L2 failed CI at least twice in its first day or so on `staging` (#564's run and #570's, above), against 9 posts in 60 here. *(Reworded at review round 1, finding 2: an earlier draft said CI's runners lose it more often, which nothing showed. Round 1's count, 1 failure in 26 runs, read each run's final result only, so it missed #570's first attempt.)*

**It reproduces on this Mac, under Node 22.23.1 (CI's Node 22) and Node 24.18.0.**
- **The adapter alone.** A plain `http.createServer` around the real `toNodeHandler` with a 1 MiB cap, and fetch posting 2 MB, under Node 24: 101 of 300 posts failed (67 `ECONNRESET`, 34 `EPIPE`); another run, 90 of 300. The rest got 413.
- **The suite's own server.** A copy of the suite cut down to L2, with its 2 MB post repeated 60 times against the spawned `tapestry-mcp --http`, under Node 22: 9 of 60 failed (4 `EPIPE`, 5 `ECONNRESET`). So a 40-post loop fails with near certainty, while one post passes about 85% of the time.
- **The fix shape, tried before any story.** Reading the rest of the declared body, and throwing it away, before the adapter answers: 100 of 100 in the standalone script, and 60 of 60 against the suite's server (an uncommitted change, reverted).

**Fix shape.** Story `mcp-server` #6: when a request declares a body over the cap, the server reads the rest of it and throws it away before the adapter answers, for at most 10 s or 8 MiB (the ceiling added at review round 1, finding 4). The caps stay 16 KiB and 1 MiB, and the answer is the adapter's own 413. It is never a retry in the test, and L2 is not loosened.

**Not covered here.** A body over the cap sent chunked, with no `Content-Length`, also loses its 413 most of the time: 74 of 100 in the standalone script, because the adapter stops reading partway through. The drain acts on the declared length, so it doesn't reach that case. No suite sends one; its own row is `2026-12-22-mcp-http-chunked-oversized-body-reset`.

**Pointer:** `engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md`. The CI log, the standalone scripts and their output are in the worktree's `tmp/mcp-l2/`, to be copied to the main checkout's `tmp/mcp-l2/`.
