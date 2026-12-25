# HW8 in the MCP server's HTTP suite failed a full gate: its stand-in instance stopped listening but kept an open connection, and the write went through on it

**Id:** 2026-12-25-hw8-write-on-leftover-connection
**Type:** bug
**Opened:** 2026-12-25 (the review of story `graph-health-overview` #2, which touches no MCP code)
**Status:** DONE
**Done:** 2026-12-25. Fixed in the test, at its root: before the stand-in answers the last request, it ends each other connection and waits until it is closed from both sides.

**What was seen.** The full gate on `d493c9505`, run on a 4-CPU Linux container (record `20261225T011914Z-16069-abfb`): 14704 passed, 1 failed. HW8's step 10 wants `not-sent` when the instance stops listening between the MCP server's checks and its write. The write was answered `created`.

**The cause is in the test.** The stand-in called `server.close()`, which refuses new connections and leaves open ones open. In each failure caught, the write came in on a connection that was already open and had sent no request yet. So it reached the stand-in, which saved it and said so. The MCP server reported that truthfully.

**It reproduces under load.** Eight copies of HW8 at once, six rounds each: 9 of 48 failed before the fix, 0 of 96 after. No wait or retry was added.

**Pointer:** `test/mcp-server-http.test.js`, HW8; OPERATIONS.md §15.
