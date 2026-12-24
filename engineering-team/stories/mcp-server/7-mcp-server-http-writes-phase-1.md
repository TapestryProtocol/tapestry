# Story 7: Phase 1 writes over HTTP in the MCP server

**Status:** Draft
**Created:** 2026-12-22
**Type:** Feature

## Background

Stories 2 and 3 shipped gated write phases over stdio (`TAPESTRY_MCP_WRITES`) and read-only Streamable HTTP + OAuth 2.1 (`--http`). Remote assistants could read a brain over the web, but any `TAPESTRY_MCP_WRITES` value other than `off` stopped the HTTP server at startup.

This story enables additive, non-destructive phase-1 writes (`graph create-element`, `graph add-relationship`, `graph create-concept`, refusing `tolerate` on `graph create-element`) over HTTP behind explicit server opt-in, separate per-grant user approval in plain language, a write audit log linked to instance change entries, and a per-grant write rate limit. Phase 2 remains refused over HTTP.

## User-facing description

As an instance owner connecting a remote assistant over HTTP, I want writes to stay off by default and, when I opt into phase 1, to approve reading and adding separately on a plain-language screen, see a record of every write an assistant makes, bound how fast each assistant can write, and stop writes immediately when I revoke access.

## Acceptance criteria

- [ ] **AC1 — Off by default; phase 2 still refused over HTTP.**
  - Unset or `TAPESTRY_MCP_WRITES=off` over HTTP behaves identically to Story 3 (no write scope advertised, no write checkbox on consent, reads only).
  - `TAPESTRY_MCP_WRITES=phase-2` over HTTP stops at startup with exit 2.
- [ ] **AC2 — HTTP phase-1 roster and `tolerate` refusal.**
  - With `TAPESTRY_MCP_WRITES=phase-1` and a writing grant, only `graph_create_element`, `graph_add_relationship`, and `graph_create_concept` are offered as writes; `tolerate` is omitted from `graph_create_element`'s input schema and refused (`input-not-allowed`) before reaching the instance.
  - Repeating any of the three writes does not alter or remove any existing node or link.
- [ ] **AC3 — Separate per-grant approval and scope discipline.**
  - On the consent page, writing is an explicit, unchecked-by-default opt-in separate from reading.
  - A reading grant on a `phase-1` server sees zero write tools and any call to a write tool is refused (`tool-not-offered`) without reaching the instance.
  - Renewing a reading grant cannot add writing (`invalid_scope`), pre-existing grants from older stores stay read-only, and refreshing a writing grant may narrow writes away.
- [ ] **AC4 — Write audit log.**
  - Every remote write preflights the audit log (`audit-unavailable` before reaching the instance if unwritable) and records approval/grant ID, assistant/client, timestamp, operation, outcome, and `changeId` linking to the instance's `graph history`, readable via `tapestry-mcp writes list [--json]`.
  - If saving the audit record fails after a committed write, the server emits a structured fallback entry to stderr without hiding the committed result.
- [ ] **AC5 — Per-grant write rate limit and immediate revocation.**
  - `TAPESTRY_MCP_WRITE_RATE_LIMIT` (default `30` writes/min/grant) refuses excess writes (`rate-limited`) without reaching the instance while leaving reads and other grants unaffected.
  - Revoking a writing grant (`tapestry-mcp grants revoke` or `POST /oauth/revoke`) stops writes at the next request.
- [ ] **AC6 — Plain-language human screens and updated docs.**
  - Approval, pairing, unpaired, and error screens avoid protocol jargon (`nostr`, `key`, `sign`, `grant`, `scope`, `concept`) wherever plain words exist.
  - Proposed ADR `0007`, amendments to `0002`/`0003`/`0006`, `clients/mcp/README.md`, `docs/STACK.md`, and per-grant MCP instructions reflect HTTP phase-1 writes.

## Concepts touched

None.

## Out of scope

- Phase 2 writes over HTTP (modifying existing nodes or properties).
- Opening `tolerate` on `graph create-element` over HTTP.
- Changing stdio's `phase-1` write roster (left to maintainers in ADR 0007).
- Instance-side per-client roles (Story 4).

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md`
- Test plan: `engineering-team/stories/mcp-server/7-mcp-server-http-writes-phase-1.test-plan.md`
