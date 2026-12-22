# The MCP server's HTTP mode loses its 413 most of the time when a body over the 1 MiB cap comes chunked, with no Content-Length

**Id:** 2026-12-22-mcp-http-chunked-oversized-body-reset
**Type:** bug
**Opened:** 2026-12-22 (found while fixing ledger row `2026-12-22-mcp-http-oversized-body-reset`, story `mcp-server` #6)
**Status:** OPEN
**Done:** —

**What was seen.** A plain `http.createServer` around the real `toNodeHandler` (`@modelcontextprotocol/node` 2.1.3) with a 1 MiB cap. Node 24's fetch posted a 2 MB body as a stream in two parts, so it went chunked, with no `Content-Length`. 26 of 100 posts got their 413. The other 74 failed with "fetch failed": 69 `EPIPE`, 5 `ECONNRESET`. That was with story `mcp-server` #6's drain in place, which doesn't reach this case.

**Why.** With no declared length, the adapter reads the body as it comes. Once it has more than 1 MiB it stops reading and answers 413 with `connection: close`, while the client is still sending. That is the same reset as in row `2026-12-22-mcp-http-oversized-body-reset`. Story #6's fix acts before the adapter, on the declared length, so a chunked body passes it untouched.

**Who it hurts.** Little today: the MCP SDK's own client sends each message as a string, which goes out with a `Content-Length`, and no suite sends a chunked body over the cap. It matters only to a client that streams a large request body.

**Fix shapes.**
- Read a chunked body in `clients/mcp/src/http.js` before the adapter does, up to the cap. Once it passes the cap, read the rest and throw it away (bounded, as story #6's drain is), then let the adapter refuse it. That means handing the adapter a stream that replays what was read.
- Or ask the SDK upstream for a staged close after its 413 (RFC 9112 §9.6).

**Pointer:** ledger row `2026-12-22-mcp-http-oversized-body-reset`; `engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md` § Out of scope.
