# Story 1: The MCP server over a Tapestry instance's operations, reads only

**Status:** Draft
**Created:** 2026-12-19
**Type:** Feature

## Background

Decision D14 of [docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md](../../../docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md) settles
how agents reach a Tapestry instance's graph operations: through thin clients in this repository made from the
instance's own list of declarations (`GET /api/tapestry/operations`), with the instance remaining the sole authority on
inputs, rules and access. The external CLI (`clients/cli`, ADR `graph-operations-foundation/0006`) is the first such
client, built as a library with a thin `bin` specifically "so the later MCP server can reuse its identity, sign-in,
list and call code" (ADR 0006, Consequences). D15 keeps older tools working alongside while agents move onto the
operations stack.

Today, MCP-capable desktop clients that do not run shell commands cannot reach a Tapestry instance's operations.
`docs/STACK.md` notes that the MCP server planned in D14 is not yet built.

Because the instance currently admits every admin key to all `owner-and-admins` reads and writes (there is no
read-only role yet), this first story exposes read operations only via a client-side filter — explicitly recorded as a
stopgap to be replaced once the instance enforces a read-only role (Story 4).

## User-facing description

As a person using an MCP-capable assistant on my machine, I want a local stdio MCP server that exposes my Tapestry
instance's read operations as MCP tools generated from the instance's operations list, so that my assistant can search,
inspect and walk my concept graph without raw Cypher, without the owner's key, and without write access by default.

As a maintainer, I want the MCP server to reuse the external CLI's client library with no copied protocol or auth code,
to stay cleanly modular so each layer can be replaced independently, and to stay out of the instance's Docker image and
root dependency tree.

## Acceptance criteria

- [ ] **AC1 — Tools come from the instance's list at run time.**
  - Given a Tapestry instance serving `GET /api/tapestry/operations`, when an MCP client connects over stdio and calls
    `tools/list`, then every offered tool is generated from the instance's list rather than hardcoded in the server.
  - Given a second instance with an additional read operation in its catalog, then the same server binary exposes the
    new tool with no change to the server's code.
  - Each tool's name is `<group>_<operation>` with characters outside `[A-Za-z0-9_]` replaced by `_` in one documented
    way. Its description carries the declaration's `summary` and `description`. Its `inputSchema` is one JSON Schema
    object derived from the declaration's `inputs` (`type: "object"`, `properties` with descriptions and schemas, and
    `required` for required inputs). Each `read` tool carries `annotations.readOnlyHint === true` (with
    `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`).
- [ ] **AC2 — Reads only by default, and never-offered exclusions.**
  - Every `write` operation is excluded from `tools/list`.
  - Every `owner-only` operation (by the list's `access` field), every `lifecycle` operation, and every delete-like
    graph write is excluded regardless of configuration.
  - Given an MCP client calls a tool name that is not offered (for example a write, a lifecycle operation, an
    owner-only operation, or an unknown name), then the server returns an MCP tool error (`isError: true`) and sends no
    call for that operation to the instance.
- [ ] **AC3 — Calling a tool and returning answers unchanged.**
  - Given an offered read tool is called with declared inputs, then the server sends the request to that operation's
    route and method with those inputs and returns the instance's JSON answer unchanged as text content.
  - Given a paged read operation, the server returns that single page and its `cursor` without automatically following
    cursors.
  - Given an instance refusal (4xx, including an operation's declared refusal or 400 invalid input), the server returns
    an MCP tool error (`isError: true`) whose text includes the refusal's `code`.
- [ ] **AC4 — Identity, sign-in, session reuse and 401 retry via the CLI's library.**
  - Configuration uses the CLI's own environment variables and home config (`TAPESTRY_INSTANCE`, `TAPESTRY_HOME`,
    `TAPESTRY_PROFILE`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`/`TAPESTRY_PUBKEY`,
    `TAPESTRY_TIMEOUT`, and `config.json`), so one setup serves both clients.
  - The server signs in with the agent's key, reuses the kept session across calls, signs in once more and retries
    after the instance's own sign-in 401 (never on an operation's declared 401), never sends a secret key, and reaches
    the instance only through sign-in routes and `/api/tapestry/`.
  - Missing or invalid configuration (such as no instance, no key, or a world-readable key file) stops the server at
    startup with a plain error on stderr and a non-zero exit code.
- [ ] **AC5 — Generated answering instructions.**
  - The server sends MCP `instructions` at initialization, generated at start from `clients/cli/skill/SKILL.md`'s jobs
    table mapped to MCP tool names (for offered tools), plus general answering rules: follow the links of what you
    found (`graph_walk` from it) before answering; say something is not in the graph only after a search and a walk
    found nothing; prefer one call that returns many nodes to many calls that return one.
  - Instructions are generated from `SKILL.md` at run time, never hand-copied. A test fails if the skill's jobs table
    and the generated instructions drift.
- [ ] **AC6 — No copied code and replaceable modular layout.**
  - `clients/mcp/` imports `clients/cli/`'s library for identity, sign-in, listing and calling. The only change inside
    `clients/cli/` is exporting `context` from `clients/cli/src/main.js`, with the CLI's existing suite passing
    unchanged.
  - The mapping module is pure and imports nothing from any transport. The stdio transport module imports nothing from
    any other transport.
- [ ] **AC7 — Package, CI, container isolation and documentation.**
  - `clients/mcp/package.json` declares `name: "tapestry-operations-mcp"`, `private: true`, `license: "AGPL-3.0"`,
    `engines.node: ">=20"`, `"type": "module"`, exact dependency `@modelcontextprotocol/server: "2.6.0"` and exact
    devDependency `@modelcontextprotocol/client: "2.6.0"`, with its own `package-lock.json`.
  - `clients/mcp/bin/tapestry-mcp.js` has a node shebang and is executable.
  - `clients/mcp` stays out of the Docker image (`.dockerignore` lists `clients/`), nothing under `src/` or `bin/`
    loads `clients/mcp`, and root `package.json` is unchanged.
  - CI runs `npm ci` in `clients/mcp` before `npm test` (`.github/workflows/test.yml`, with a `CHANGELOG.md` row), and
    the new test suite fails with a plain message (never skips) when `clients/mcp/node_modules` is missing.
  - `clients/mcp/README.md`, `docs/STACK.md`, `README.md` and `docs/QUICKSTART.md` document the MCP server.

## Concepts touched

None. The MCP server reads no concept definitions itself; it only forwards tool calls to the instance's declared
operations.

## Out of scope

- Write operations and write phases (Story 2).
- Streamable HTTP transport and OAuth 2.1 sign-in (Story 3).
- Instance-side read-only role (Story 4) and context-for-a-question read operation (Story 5).
- Publishing `clients/mcp` to npm or packaging desktop extensions.
- Any change to `src/` or `firmware/`.

## Open questions

- Does the owner approve the `clients/mcp/` layout, the `<group>_<operation>` tool-naming rule (hyphens to
  underscores), and option B for CI (`npm ci` in `clients/mcp` before `npm test`)? Defaults are recorded in ADR 0001
  for review in the pull request.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md`
- Test plan: `engineering-team/stories/mcp-server/1-mcp-server-reads.test-plan.md`
- Review: (pending owner review)
