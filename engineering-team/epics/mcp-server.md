# Epic: mcp-server

**Created:** 2026-12-19
**Status:** Active

## Goal

Build the MCP server planned in decision D14 of
[docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md](../../docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md): a second thin client of a
Tapestry instance's `/api/tapestry/` operations API, beside the external CLI (`clients/cli`, ADR
`graph-operations-foundation/0006`). Every MCP tool is generated at run time from the instance's own operations list
(`GET /api/tapestry/operations`), and the server shares the external CLI's library for identity, sign-in, listing and
calling operations.

## Why it matters

MCP-capable assistants (desktop clients locally over stdio, and web or mobile clients remotely over Streamable HTTP)
cannot execute shell commands to drive the external CLI. Exposing the instance's operations over MCP gives those
assistants direct access to the owner's concept graph through the guarded operations — without raw Cypher, without the
owner's key, and without maintaining a second hand-written catalog of operations that drifts from the instance.

## Stories

1. `stories/mcp-server/1-mcp-server-reads.md` — the MCP server, reads only: stdio transport, tools generated at run
   time from the instance's operations list, answering instructions generated from the CLI's skill, contract tests,
   README, CI install step, and `docs/STACK.md`.
2. `stories/mcp-server/2-mcp-server-writes.md` — writes gated by explicit phase configuration (`TAPESTRY_MCP_WRITES`),
   off by default, with never-offered exclusions enforced across every phase.
3. `stories/mcp-server/3-mcp-server-http-oauth.md` — Streamable HTTP transport at `/mcp` with OAuth 2.1 authorization
   (Protected Resource Metadata, Authorization Server Metadata, Client ID Metadata Documents, dynamic registration,
   PKCE S256, NIP-07 nostr consent, audience-bound tokens, rotating refresh tokens, no token passthrough).
4. `stories/mcp-server/4-instance-read-only-role.md` — proposal (draft, no code) for an instance-side read-only role
   enforced in `src/operations/http.js`, replacing the MCP server's read-only filter stopgap.
5. `stories/mcp-server/5-instance-context-read.md` — proposal (draft, no code) for a general context-for-a-question
   read operation (search plus bounded walk in one call).
6. `stories/mcp-server/6-oversized-body-413-arrives.md` — bug: a body over the cap sometimes got a reset in place of
   its 413, because the 413 went out before the body was read; the fix reads and throws away the rest first, for at
   most 10 s or 8 MiB. Ledger row `2026-12-22-mcp-http-oversized-body-reset`; joins book `honest-test-gate`.
7. `stories/mcp-server/7-mcp-server-http-writes-phase-1.md` — opt-in phase-1 writes over HTTP (`graph create-element`
   without `tolerate`, `graph add-relationship`, `graph create-concept`), off by default, with separate unchecked
   approval on a plain-language screen, per-grant tool filtering, write audit log (`tapestry-mcp writes list`), and
   per-grant write rate limits (Proposed ADR `mcp-server/0007`).
8. `stories/mcp-server/8-mcp-server-http-writes-phase-2-gate.md` — opt-in phase-2 writes over HTTP behind its own
   off-by-default setting (`TAPESTRY_MCP_HTTP_PHASE_2=on`), separate plain-language consent warning that existing notes
   may change, and automated gate tests `GATE1`–`GATE5` (Proposed ADR `mcp-server/0008`).
9. `stories/mcp-server/9-mcp-server-web-pairing.md` — opt-in web pairing for hosted brains (`TAPESTRY_MCP_WEB_PAIRING=on`,
   off by default) mounting `/oauth/pair/start` via `createStorePairingIssuer` without terminal access (Proposed ADR
   `mcp-server/0009`).

## Key facts / guardrails

- **The server defines nothing.** Every tool comes from `GET /api/tapestry/operations` at run time. No operation name,
  route, input or rule is written into the server's code, except the filter tables for never-offered operations and
  write phases.
- **No copied code.** `clients/mcp/` imports `clients/cli/`'s library for identity, sign-in, listing and calling.
- **Three replaceable parts.** Client (CLI library), pure mapping (operations list ↔ MCP tools/calls), and transport
  with person sign-in (stdio or HTTP+OAuth) sit in separate modules with narrow interfaces; mapping imports nothing
  from a transport, and transports do not import one another.
- **Shared capabilities belong in the instance.** The server holds no brain state, caches nothing beyond one run's
  list, and adds no graph logic. Client-side read-only filtering is a named stopgap until Story 4 lands.
- **Tests are the contract.** Suites drive the server from outside as an MCP client against a throwaway instance, so a
  replacement implementation passes the same suite.
- **Never offered, whatever the configuration:** owner-only operations (by `access`), every `lifecycle` operation, and
  delete-like graph writes.
- **Out of the instance image.** `clients/` is already listed in `.dockerignore`; `clients/mcp` keeps its own
  `package.json` and `package-lock.json` and never adds runtime or dev dependencies to the root `package.json`.
