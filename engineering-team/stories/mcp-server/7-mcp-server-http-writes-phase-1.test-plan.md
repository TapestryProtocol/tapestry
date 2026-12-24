# Test Plan: Story 7 — Phase 1 writes over HTTP in the MCP server

**Story:** `engineering-team/stories/mcp-server/7-mcp-server-http-writes-phase-1.md`
**ADR:** `engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md`
**Date:** 2026-12-22

Extends `test/mcp-server-http.test.js` (updating `F3`, `A4`, and `C1` and adding `HW1`–`HW18`) against both the fixture instance and a real-catalog `externalCliServer.js` over `graphFake.js` (`createElementGraph.js`).

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | `F3`, `A4`, `HW1`: default/unset HTTP server matches Story 3 (no write scope, no write opt-in, reads only); `phase-2` and invalid `TAPESTRY_MCP_WRITE_RATE_LIMIT` stop at startup with exit 2 | `test/mcp-server-http.test.js` | integration |
| AC2 | `HW2`: against the real catalog + `graphFake`, a writing grant sees only `graph_create_element` (without `tolerate`), `graph_add_relationship`, and `graph_create_concept`; refuses `tolerate` (`input-not-allowed`) and non-phase-1 ops (`tool-not-offered`) without hitting instance; executes all three and proves repeats leave graph state unchanged | same | integration (real catalog) |
| AC3 | `HW1`, `HW3`: unchecked opt-in on `phase-1` server yields a reading grant with zero write tools and local refusal; tampered `approved_writes` fails 400; renewing a reading grant cannot widen (`invalid_scope`); pre-existing grants without `writes` stay read-only; narrowed refresh drops writes | same | integration |
| AC4 | `HW2`, `HW4`: every remote write leaves a `0600` JSONL audit entry (`grantId`, `clientId`, `clientName`, `at`, `operation`, `changeId`) matching instance `graph_history` and readable via `tapestry-mcp writes list`; unwritable audit path refuses before calling instance (`audit-unavailable`); post-commit record throw logs structured fallback to `onError` and returns committed result | same | integration + unit |
| AC5 | `HW5`, `HW6`: `TAPESTRY_MCP_WRITE_RATE_LIMIT=2` refuses the 3rd write (`rate-limited`) locally while reads and a second grant succeed; `grants revoke` and `POST /oauth/revoke` each stop writes with `401` at the next request | same | integration |
| AC6 | `C1`, `HW7`: scans visible HTML and prompt text across consent (read-only & phase-1), pairing, unpaired, prefetch, expired, `429`, cap, deny-redirect, and error screens read by the test for forbidden jargon words | same | integration |
| Hardening | `HW8`: write-ahead audit recording distinguishes `not-sent`, `refused`, and `unknown` (including drops, timeouts, gateway 504 JSON/HTML, and process kill), scrubs machine details from assistant errors, and prints non-contradictory `writes list` lines | same | integration |
| Hardening | `HW9`: `ruling` input is omitted from `inputSchema` and refused locally on all 7 HTTP write tools in both phases while protected concepts stay refused and stdio keeps `ruling` | same | integration (real catalog) |
| Hardening | `HW10`: with HTTP writing on, server starts only as `admin` (refusing `owner`, `local`, unknown, missing caller, and unreachable) and re-checks role fresh before every HTTP write while keeping reads working | same | integration |
| Hardening | `HW11`: caller-chosen names with newlines, CR, ANSI, and bidi control characters print on one sanitized line in `writes list`, `grants list`, and `pair list` while `--json` stays raw | same | integration |
| Hardening | `HW12`: damaged and half-written audit lines still show readable entries with exit `1`, partial disk writes refuse before calling the instance and force lines with `fsyncSync`, and the next write lands on a fresh line | same | integration + unit |
| Hardening | `HW13`: `X-Forwarded-For` scans right-to-left stopping at unreadable entries and parses `ip:port`; empty or overly wide proxy ranges stop startup | same | unit + integration |
| Hardening | `HW14`: per-grant sliding-window write rate limit allows strictly at most `N` writes in any 60-second window (including the first 60 seconds) without changing OAuth sign-in limits | same | unit + integration |
| Hardening | `HW15`: existing `0755` folders stay `0755` after sign-in and write with the default sibling layout, newly created folders get `0700`, and store and audit files stay `0600` | same | integration |
| Hardening | `HW16`: shared `owner-view` interface serves CLI and live callers, `requireAuth` fails closed when auth is absent, `WRITE_AUDIT_METHODS` requires `begin`, and the README's phase-2 lines and a fixed list of phase-2 phrases in the five docs match | same | integration + unit |
| Hardening | `HW17`: undeclared server/proxy JSON answers (`500`/`502`/`503`/`504`/`520`/`524`/`408`, `200` without `success: true`, undeclared `4xx`) across all seven HTTP writes are recorded and told as unknown while declared refusals stay refused; pre-send connect/DNS failures give `not-sent` while post-send drops give `unknown` | same | integration + unit |
| Hardening | `HW18`: `tools/list`, `instance-unavailable`, and read `call-failed` errors scrub internal addresses, writes arriving before the operations list loads are audited, final install-state check runs after caller role check right before `begin` and send, `createTapestryMcpFactory` requires `verifyWriteCallerRole`, `firmwareGuard`, and `writeAudit` when HTTP writes are enabled, and plain-member classification uses structured `403` refusals | same | integration + unit |
| Hardening | `HW19`: undeclared read errors over HTTP (`500` JSON, `502` JSON/HTML, undeclared `404`, wrong-status declared code, `200` with `success: false`) return one plain sentence and log details to server stderr while declared refusals pass unchanged | same | integration |
| Hardening | `HW20`: throwing firmware guard refuses and audits, unloaded-operations audit lines obey the per-approval cap, declared refusals require both status and code, undeclared `429` is unknown, mixed `AggregateError` connection errors are `not-sent` only when every error is pre-send, redirect and `413` stay `refused` / nothing changed, and role and firmware-guard reads (including the final install-state read) stop at their 15s time limit | same | integration + unit |

## How to run

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js
```

## Verification

Before implementing the changes on branch `feat/mcp-http-writes-phase-1`, `node test/mcp-server-http.test.js` exited 1 with `mcp-server-http: 65 passed, 9 failed, 0 skipped` (`A4`, `C1`, `HW1`–`HW7`).
