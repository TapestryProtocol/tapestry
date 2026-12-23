# Test Plan: Story 7 — Phase 1 writes over HTTP in the MCP server

**Story:** `engineering-team/stories/mcp-server/7-mcp-server-http-writes-phase-1.md`
**ADR:** `engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md`
**Date:** 2026-12-22

Extends `test/mcp-server-http.test.js` (updating `F3`, `A4`, and `C1` and adding `HW1`–`HW7`) against both the fixture instance and a real-catalog `externalCliServer.js` over `graphFake.js` (`createElementGraph.js`).

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | `F3`, `A4`, `HW1`: default/unset HTTP server matches Story 3 (no write scope, no write opt-in, reads only); `phase-2` and invalid `TAPESTRY_MCP_WRITE_RATE_LIMIT` stop at startup with exit 2 | `test/mcp-server-http.test.js` | integration |
| AC2 | `HW2`: against the real catalog + `graphFake`, a writing grant sees only `graph_create_element` (without `tolerate`), `graph_add_relationship`, and `graph_create_concept`; refuses `tolerate` (`input-not-allowed`) and non-phase-1 ops (`tool-not-offered`) without hitting instance; executes all three and proves repeats leave graph state unchanged | same | integration (real catalog) |
| AC3 | `HW1`, `HW3`: unchecked opt-in on `phase-1` server yields a reading grant with zero write tools and local refusal; tampered `approved_writes` fails 400; renewing a reading grant cannot widen (`invalid_scope`); pre-existing grants without `writes` stay read-only; narrowed refresh drops writes | same | integration |
| AC4 | `HW2`, `HW4`: every remote write leaves a `0600` JSONL audit entry (`grantId`, `clientId`, `clientName`, `at`, `operation`, `changeId`) matching instance `graph_history` and readable via `tapestry-mcp writes list`; unwritable audit path refuses before calling instance (`audit-unavailable`); post-commit record throw logs structured fallback to `onError` and returns committed result | same | integration + unit |
| AC5 | `HW5`, `HW6`: `TAPESTRY_MCP_WRITE_RATE_LIMIT=2` refuses the 3rd write (`rate-limited`) locally while reads and a second grant succeed; `grants revoke` and `POST /oauth/revoke` each stop writes with `401` at the next request | same | integration |
| AC6 | `C1`, `HW7`: scans visible HTML and prompt text across consent (read-only & phase-1), pairing, unpaired, and error screens for forbidden jargon words with pinned exceptions explicitly listed | same | integration |

## How to run

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js
```

## Verification

Before implementing the changes on branch `feat/mcp-http-writes-phase-1`, `node test/mcp-server-http.test.js` exited 1 with `mcp-server-http: 65 passed, 9 failed, 0 skipped` (`A4`, `C1`, `HW1`–`HW7`).
