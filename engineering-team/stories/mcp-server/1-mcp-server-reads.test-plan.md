# Test Plan: Story 1 — The MCP server over a Tapestry instance's operations, reads only

**Story:** `engineering-team/stories/mcp-server/1-mcp-server-reads.md`
**ADR:** `engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md`
**Date:** 2026-12-19

One new stack-free contract suite (`test/mcp-server.test.js`), registered in `test/registry.js`. It starts throwaway
`test/helpers/externalCliServer.js` child instances (fixture catalogs and the real `src/operations/catalog`) on
ephemeral loopback ports and drives `clients/mcp/bin/tapestry-mcp.js` as a child process through
`@modelcontextprotocol/client` (`Client`, `StdioClientTransport`). Keys are generated fresh inside the suite. The
server child receives only `PATH`, a temporary `HOME`, a temporary `TAPESTRY_HOME`, and the explicit configuration
under test.

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | `T1`: fixture catalog read tools appear with `<group>_<operation>` names (`-` → `_`) and zero hardcoded operations | `test/mcp-server.test.js` | integration (MCP client → child server → child instance) |
| AC1 | `T2`: second instance with an added read (`graph added-later`) exposes `graph_added_later` and runs it with no server change; first instance does not list it | same | integration (two instances) |
| AC1 | `T3`: tool metadata matches declaration: summary + description, single JSON Schema object `inputSchema` (`properties`, `required`, descriptions), and read annotations (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`) | same | integration |
| AC1 | `T4`: against the real catalog, all 44 allowed reads (40 graph, 3 rules, 1 export) are listed with normalized names, schemas and `readOnlyHint: true` | same | integration (real catalog) |
| AC2 | `G1`: reads-only default excludes writes (`graph_write_thing`, `graph_needs_approval`) on the fixture catalog | same | integration |
| AC2 | `G2`: never-offered exclusions hold even when signed in as owner on the fixture catalog (`owner-only`, `lifecycle`, delete-like) | same | integration |
| AC2 | `G3`: never-offered exclusions hold on the real catalog for both owner and admin: zero writes, zero `owner-only`, zero `lifecycle_*`, zero delete-like tools | same | integration (real catalog) |
| AC2 | `G4`: calling an unoffered tool (`graph_write_thing`, `lifecycle_owner_thing`, `graph_delete_node`, unknown name) returns an MCP tool error (`isError: true`) and sends no request for that route to the instance | same | integration |
| AC3 | `C1`: calling `graph_echo_inputs` reaches `GET /api/tapestry/graph/echo-inputs` with typed query params and returns the instance's JSON answer unchanged as text | same | integration |
| AC3 | `C2`: calling paged `graph_pages` returns page 1 and `cursor: 'c1'` without auto-following; passing `cursor: 'c1'` returns page 2; one instance call per tool call | same | integration |
| AC3 | `C3`: declared refusal (404 `not-found`) returns an MCP tool error (`isError: true`) naming `not-found` and the refusal payload | same | integration |
| AC3 | `C4`: missing/invalid inputs reach the instance and come back as MCP tool errors naming `missing-input` / `invalid-input` | same | integration |
| AC3 | `C5`: declared 403 (`not-yours`) returns an MCP tool error naming `not-yours` | same | integration |
| AC3 | `C6`: instance 500 (`failed`) returns an MCP tool error naming `failed` | same | integration |
| AC4 | `S1`: admin key signs in once (kind 22242 challenge) and reuses the session across later calls | same | integration |
| AC4 | `S2`: after `/forget`, the next call re-signs-in once and succeeds; a second `/forget` in the same server process also re-signs-in once and succeeds | same | integration |
| AC4 | `S3`: a read's own declared 401 (`read-401`) returns an MCP tool error naming its code, runs once without retrying or re-signing-in, and keeps the session usable | same | integration |
| AC4 | `S4`: shared CLI config works with `TAPESTRY_PROFILE` + `config.json`, `TAPESTRY_SECRET_KEY`, and `TAPESTRY_KEY_FILE` | same | integration |
| AC4 | `S5`: invalid startup config (no instance, no key, world-readable key file, non-loopback `http://`) stops the server with a plain error on stderr and non-zero exit, sending nothing | same | integration |
| AC4 | `S6`: a stranger key (neither owner nor admin) fails cleanly without leaking any secret | same | integration |
| AC5 | `N1`: `client.getInstructions()` on the real catalog carries the answering rules and maps `clients/cli/skill/SKILL.md`'s jobs table to MCP tool names for every offered read, with no unoffered operation in the jobs table | same | integration (real catalog) |
| AC5 | `N2`: no source file under `clients/mcp/` hardcodes the skill's read-operation list, proving instructions are generated from `SKILL.md` rather than hand-copied | same | structural |
| AC6 | `P6`: `clients/cli/src/main.js` exports `context`, resolving `{ origin, identity, home, io, http }` from env/config | same | unit |
| AC7 | `P1`: `clients/mcp/package.json` metadata, `"type": "module"`, Node `>=20`, exact pins `@modelcontextprotocol/server` 2.6.0 and `@modelcontextprotocol/client` 2.6.0, and `package-lock.json` | same | structural |
| AC7 | `P2`: `clients/mcp/bin/tapestry-mcp.js` has `#!/usr/bin/env node` and executable permissions | same | structural |
| AC7 | `P3`: `.dockerignore` lists `clients/`, nothing in `src/` or `bin/` loads `clients/mcp`, and root `package.json` has no `@modelcontextprotocol/*` dependency | same | structural |
| AC7 | `P4`: `.github/workflows/test.yml` installs `clients/mcp` dependencies (`npm ci`) before `npm test` | same | structural |
| AC7 | `P5`: `clients/mcp/README.md` covers install, stdio setup, example client config, env configuration, never-offered operations, and the read-only stopgap | same | structural |
| AC4, AC5 | `A1`: every recorded request to any test instance went only to sign-in routes or `/api/tapestry/`, carrying `User-Agent: tapestry-operations-cli/<version>` | same | integration (all records) |
| AC4 | `A2`: only kind 22242 sign-in events went to `login-user`, no other request carried a signature, and no request carried any secret key | same | integration (all records) |
| AC4 | `A3`: `clients/mcp/` loads no WebSocket, relay, pool or NIP-46 module | same | structural |

## Edge cases

- [x] Second `/forget` in one long-lived server process (`S2`), verifying `signedInAgain` does not latch permanently across calls.
- [x] Declared 401 on an operation (`S3`), verifying it never retries or drops a valid session.
- [x] Calling a write, lifecycle, owner-only or delete-like tool by name (`G4`), paired with asserting valid calls ran and zero forbidden routes reached the instance.
- [x] Missing `clients/mcp/node_modules`: fails immediately with a plain error naming `cd clients/mcp && npm ci`, never skips.
- [x] Every "never" assertion is paired with a positive path check (`A1`/`A2` assert positive request/sign-in counts; `G4` asserts the server answered valid calls on the same connection; `S5` asserts the server started cleanly with valid config).

## Added after review

| ID | What it holds |
|---|---|
| N3 | The answering rules in the instructions are the bullets of SKILL.md's `## Answering`, operations named as tools; `instructions.js` holds none of its own. |
| N4 | A skill without `## Answering` or `## The operations, by job` stops the server at start, naming the heading. |
| L1 | On one connection, a later `tools/list` follows the instance's list as it gains and drops an operation, and a call to a dropped tool is refused locally (`tool-not-offered`). The fake instance's control port gains `POST /hide` for it. |
| U1 to U5 | The pure mapping, for list shapes the loader never serves: an unknown `kind` is never offered; delete-like writes stay unoffered when a policy names them; non-object entries are skipped; a tool-name collision throws; a 2xx with `success: false` is a tool error. |

G4 now also asserts the refusal's code, `tool-not-offered`. T4, G3 and N1 no longer pin catalog counts; they compare against sets built from the loader, with a floor.

## Test infrastructure

- **Runner:** `node test/mcp-server.test.js` standalone, or `GATE_JOBS=6 npm test` via `test/registry.js`.
- **Prerequisites:** `npm ci` at root and `cd clients/mcp && npm ci`.
- **Stack:** None (all instances are `test/helpers/externalCliServer.js` children on loopback with dead Neo4j/Redis/Meili endpoints).
- **Firmware state:** Not needed.

## How to run

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js
node test/external-cli.test.js
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-19 on branch `feat/mcp-server-reads` at commit `227d82541` plus this phase's uncommitted files:

`node test/mcp-server.test.js`, exit 1: `mcp-server: 1 passed, 30 failed, 0 skipped` (`P3` passes as an existing isolation invariant; all 30 feature tests fail because `clients/mcp/`, the `context` export in `clients/cli/src/main.js`, and the CI install step in `.github/workflows/test.yml` do not exist yet).
