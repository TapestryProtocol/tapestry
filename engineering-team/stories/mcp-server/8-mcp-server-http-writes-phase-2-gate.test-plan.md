# Test Plan: Story 8 — Phase 2 writes gate over HTTP in the MCP server

**Story:** `engineering-team/stories/mcp-server/8-mcp-server-http-writes-phase-2-gate.md`
**ADR:** `engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md`
**Date:** 2026-12-22

Extends `test/mcp-server-http.test.js` with `P2_OFF`, `GATE1`–`GATE5`, and startup validation rows in `A4`, driving `clients/mcp/bin/tapestry-mcp.js --http` against both the fixture instance and real-catalog `externalCliServer.js` instances seeded with `createElementGraph.js` and `seedFirmwareFixtures.js`.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | `A4`, `F3`, `P2_OFF`: `TAPESTRY_MCP_HTTP_PHASE_2` validation; `phase-2` alone still refused; with `phase-1` on and `phase-2` off, all four phase-2 writes are refused locally without reaching instance | `test/mcp-server-http.test.js` | integration (real catalog) |
| AC2 | `GATE1`: exercises all four phase-2 writes (`update-node`, `add-to-concept`, `add-property`, `update-property`), checks `was`/`now` in `graph_history`, and restores every write back to its before-state from its change record | same | integration (real catalog) |
| AC3 | `GATE2`: checks `<store>.writes.jsonl` and `tapestry-mcp writes list` record grant, assistant, timestamp, and matching `changeId` for all four phase-2 writes | same | integration (real catalog) |
| AC4 | `GATE3`: checks separate unchecked `#allow-phase-2` opt-in in plain language stating it may change notes (zero jargon words), tampered approval refusal, phase-1 grant isolation on a phase-2 server, refresh non-widening, and phase-2 narrowing | same | integration |
| AC5 | `GATE4`: checks per-grant write rate limit isolation on phase-2 writes and immediate `401` on CLI `grants revoke` and `POST /oauth/revoke` | same | integration |
| AC6 | `GATE5`, `FG1`–`FG12`: drives misbehaving assistant across unoffered tools, deletions, made-up tool names, lower/forged tokens, `acceptBreaking` and `tolerate` refusal, undeclared input refusal (including `__proto__`, and for only the call of a batch that holds it), declared input-type checking before the guard runs, firmware core, installed-firmware record and record-tag locks, firmware-made set and superset locks (including non-text key inputs) with safety ON and OFF, whole-core before/after comparison with restoring from change records, direct lock check over every node named by the installed-firmware record (`test/operations/graph/mcp-firmware-lock-every-node.test.js`, using real read answers) plus live HTTP sweep in `FG6` over a runtime-picked sample with full-record setup and whole-core comparison (full HTTP sweep over every node behind `TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1`), unknown-write and fail-closed guard edge checks, isolated guard protections, refusal audit with bounded pre-rate-limit and rate-limit logging, install-in-progress write pause across all seven writes including mid-role-check starts and final install-read ordering, slow-pipe `writes list` output, the installed-firmware reader renewing its list when the seed operation, the install route or the list's migration finishes or throws after its commit, and the first write after `lifecycle seed-firmware`, `lifecycle restore` or `lifecycle migrate`, each run in a process of its own beside the instance's server, answering `firmware-locked` for a node the new list names | same + `test/operations/graph/mcp-firmware-lock-every-node.test.js` | integration + unit |

## How to run

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js
```

## Verification

Before implementing Story 8 on branch `feat/mcp-http-writes-phase-2`, `node test/mcp-server-http.test.js` fails on the new `A4` validation rows and `GATE1`–`GATE5` (recorded in the implementation session log).
