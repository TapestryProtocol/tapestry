# Test Plan: Story 2 — Gated write phases in the MCP server

**Story:** `engineering-team/stories/mcp-server/2-mcp-server-writes.md`
**ADR:** `engineering-team/decisions/mcp-server/0002-gated-write-phases.md`
**Date:** 2026-12-19

Extends `test/mcp-server.test.js` with `W1`–`W10`, driving `clients/mcp/bin/tapestry-mcp.js` against the real catalog
(`REAL`), the read-focused fixture instance (`INST`, lacking the phase writes), and a write-enabled fixture instance
(`WRITES_INST`, declaring fixture versions of the phase-1 and phase-2 writes alongside `owner-only`, `lifecycle` and
delete-like operations).

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | `W1`: `TAPESTRY_MCP_WRITES` unset or `off` offers zero writes while reads still appear | `test/mcp-server.test.js` | integration |
| AC1 | `W2`: invalid `TAPESTRY_MCP_WRITES` values stop the server at start with a plain error naming valid values, empty stdout, non-zero exit, and zero instance requests | same | integration |
| AC2 | `W3`: on the real catalog with `TAPESTRY_MCP_WRITES=phase-1`, exactly 46 tools appear (44 reads + `graph_create_element`, `graph_add_relationship`), with write annotations and declared input schemas | same | integration (real catalog) |
| AC2 | `W4`: on the real catalog with `TAPESTRY_MCP_WRITES=phase-2`, exactly 50 tools appear (44 reads + all 6 phase-1 & phase-2 writes), tested as both owner and admin | same | integration (real catalog) |
| AC3 | `W5`: every operation in `clients/mcp/src/phases.js` (`WRITE_PHASES`) exists in `src/operations/catalog`, has `kind === 'write'`, is not `owner-only`, not `lifecycle`, and not delete-like | same | unit / catalog parity |
| AC2 | `W6`: calling enabled writes (`phase-1` and `phase-2`) sends `POST` with typed JSON body (objects, booleans, strings), returns instance JSON unchanged, and returns write refusals as `isError: true` naming `code` | same | integration |
| AC5 | `W7`: a phase write absent from the instance's list is omitted from `tools/list` and logged once on stderr (not repeated on a second `tools/list`) | same | integration |
| AC4 | `W8`: Rule 6 (`owner-only`, `lifecycle`, delete-like) holds across `off`, `phase-1` and `phase-2` on both the fixture catalog (as owner) and the real catalog (as owner and admin) | same | integration |
| AC5 | `W9`: calling a tool outside the active phase (e.g. `graph_update_node` on `phase-1`, `graph_create_element` on `off`, `graph_delete_node` on `phase-2`) returns `isError: true` and sends zero requests for those routes to the instance | same | integration |
| AC6 | `W10`: MCP `instructions` name the active write phase and list enabled writes in the `Make`/`Change` jobs table rows (excluding disabled writes); `clients/mcp/README.md` documents `TAPESTRY_MCP_WRITES` and all phases | same | integration + structural |

## Edge cases

- [x] Case-sensitivity of `TAPESTRY_MCP_WRITES` (`PHASE-1`, `Off` rejected as invalid).
- [x] Repeated `tools/list` when phase writes are missing on the instance (warning printed once, not twice).
- [x] Write refusal (e.g. `already-exists` / `invalid-fields`) returned as `isError: true` with refusal `code`.
- [x] Client calling a cached write from a higher phase (`graph_update_node` while server runs `phase-1`) never reaches instance.

## How to run

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-19 on branch `feat/mcp-server-writes` at commit `17065b01c` plus this phase's uncommitted files:

`node test/mcp-server.test.js`, exit 1: `mcp-server: 33 passed, 8 failed, 0 skipped` (W2, W3, W4, W5, W6, W7, W9 and W10 fail because `clients/mcp/src/phases.js` and `TAPESTRY_MCP_WRITES` gating are not yet implemented).

## Added after review

- `W2` also refuses an empty value, a blank one and names every object carries (`toString`, `__proto__`, `constructor`, `hasOwnProperty`).
- `W3` and `W4` count the real catalog's allowed reads from the loader rather than pinning 44.
- `W9` asserts the refusal's code, `tool-not-offered`.
- `U6`: under phase 2, an operation of another `kind` that bears a phase write's name is never offered.
