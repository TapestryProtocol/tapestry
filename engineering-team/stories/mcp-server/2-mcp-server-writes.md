# Story 2: Gated write phases in the MCP server

**Status:** Draft
**Created:** 2026-12-19
**Type:** Feature

## Background

Story 1 (`mcp-server` #1, ADR `mcp-server/0001`) shipped `clients/mcp` with all write operations disabled by default.
Once read answering is verified against a Tapestry instance, an owner may want an MCP assistant to perform a small,
well-bounded set of guarded graph writes (adding elements and relationships first, then updating nodes, adding nodes to
concepts, and editing properties), while keeping destructive operations, lifecycle operations and owner-only operations
permanently out of reach.

Because writes still pass through the instance's guarded `/api/tapestry/` write path (checking schema validation,
enumerated values, protected concepts and change entries), enabling writes in explicit opt-in phases lets an owner
widen capability step by step without adding any operation logic to the MCP server.

## User-facing description

As an instance owner operating an MCP assistant, I want write tools to remain off by default and to opt into named
write phases via configuration (`TAPESTRY_MCP_WRITES`), so that an assistant can make bounded graph edits without
gaining access to deletes, lifecycle operations or owner-only operations.

As a maintainer, I want each phase's operation list kept in one module and held against the real operations catalog by
tests, so that a renamed or removed operation breaks CI rather than failing silently for users.

## Acceptance criteria

- [ ] **AC1 — Writes stay off by default and invalid settings fail fast.**
  - When `TAPESTRY_MCP_WRITES` is unset or `off`, zero write tools are offered (identical to Story 1).
  - When `TAPESTRY_MCP_WRITES` is set to any value other than `off`, `phase-1` or `phase-2`, the server exits non-zero
    at startup with a plain error on stderr naming the valid values, writing nothing to stdout and sending no request
    to the instance.
- [ ] **AC2 — Phase 1 and Phase 2 write sets.**
  - `TAPESTRY_MCP_WRITES=phase-1` offers the read tools plus `graph create-element` and `graph add-relationship`
    (`graph_create_element`, `graph_add_relationship`).
  - `TAPESTRY_MCP_WRITES=phase-2` offers everything in `phase-1` plus `graph update-node`, `graph add-to-concept`,
    `graph add-property` and `graph update-property` (`graph_update_node`, `graph_add_to_concept`,
    `graph_add_property`, `graph_update_property`).
  - Each offered write tool carries `annotations.readOnlyHint === false`, `destructiveHint: true`,
    `idempotentHint` derived from `repeatKey`, and its full JSON Schema `inputSchema` from the instance's list.
  - Calling an enabled write tool sends `POST` to that operation's route with typed JSON inputs via `clients/cli` and
    returns the instance's JSON answer unchanged as text (or an MCP tool error naming the refusal `code`).
- [ ] **AC3 — Phase table validated against the real catalog.**
  - The phase lists live in a single module (`clients/mcp/src/phases.js`).
  - A test verifies that every operation named in every phase exists in `src/operations/catalog`, has `kind === 'write'`,
    is not `owner-only`, is not in `lifecycle`, and is not delete-like.
- [ ] **AC4 — Never-offered exclusions hold on every phase.**
  - On `off`, `phase-1` and `phase-2`, against both the real catalog (as owner and as admin) and a fixture catalog,
    zero `owner-only`, zero `lifecycle` and zero delete-like operations appear in `tools/list`.
- [ ] **AC5 — Missing phase writes warn once; unoffered calls never reach the instance.**
  - When a write named in the active phase is absent from the instance's operations list, it is omitted from
    `tools/list` and the server writes one warning to stderr naming it (not repeated on later `tools/list` calls).
  - Calling a tool name not offered in the active phase (including a write from a higher phase or a cached name from an
    earlier list) returns an MCP tool error (`isError: true`) and sends zero requests for that route to the instance.
- [ ] **AC6 — Instructions and README state which writes are on.**
  - The server's MCP `instructions` name the active write mode and include the enabled write tools in their `SKILL.md`
    jobs table rows (`Make`, `Change`), omitting disabled writes.
  - `clients/mcp/README.md` documents `TAPESTRY_MCP_WRITES` (`off`, `phase-1`, `phase-2`) and the operations each phase
    enables.

## Concepts touched

None.

## Out of scope

- Any delete-like, `lifecycle`, `import`, `export` write, or `owner-only` operation over MCP.
- Custom per-operation allowlists beyond the named phases.
- Streamable HTTP transport and OAuth 2.1 sign-in (Story 3).
- Instance-side role or write-scope enforcement (Story 4).

## Open questions

- Does the owner agree with the exact six writes split across `phase-1` and `phase-2`? Defaults are recorded in ADR
  0002 for review in the pull request.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0002-gated-write-phases.md`
- Test plan: `engineering-team/stories/mcp-server/2-mcp-server-writes.test-plan.md`
- Review: (pending owner review)
