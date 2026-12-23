# Story 8: Phase 2 writes gate over HTTP in the MCP server

**Status:** Draft
**Created:** 2026-12-22
**Type:** Feature

## Background

Story 7 (Proposed ADR `mcp-server/0007`) enabled opt-in additive phase-1 writes over HTTP while keeping phase-2 writes (`graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property`) refused at startup.

This story builds phase 2 over HTTP behind its own off-by-default switch (`TAPESTRY_MCP_HTTP_PHASE_2=on`), ensures turning on phase 1 never turns on phase 2 and a phase-1 grant never gains phase 2 without a fresh plain-language approval, and adds automated tests for all five phase-2 gate criteria.

## User-facing description

As an instance owner, I want HTTP phase-2 writes to sit behind their own off-by-default setting and separate plain-language approval warning that existing notes may change, with automated verification of change restoration, attribution, revocation, rate limits, and misbehaving-assistant boundaries before phase 2 is ever turned on for a real brain.

## Acceptance criteria

- [ ] **AC1 — Off by default and separate from phase 1.**
  - `TAPESTRY_MCP_HTTP_PHASE_2` defaults to `off`; turning on `TAPESTRY_MCP_WRITES=phase-1` never enables phase 2, and all four phase-2 tools remain refused (`tool-not-offered`) without reaching the instance.
  - `TAPESTRY_MCP_WRITES=phase-2` without `TAPESTRY_MCP_HTTP_PHASE_2=on` still stops at startup with exit 2.
  - `TAPESTRY_MCP_HTTP_PHASE_2=on` without `TAPESTRY_MCP_WRITES=phase-2` stops at startup with exit 2.
- [ ] **AC2 — Gate 1 (restore from `was` records).**
  - Automated test `GATE1` proves each of the four phase-2 writes records its earlier value (`was`) in `graph history` and restores each write back to its before-state from that change record.
- [ ] **AC3 — Gate 2 (attribution audit log).**
  - Automated test `GATE2` proves all four phase-2 writes record approval/grant, assistant, timestamp, and matching `changeId`, readable via `tapestry-mcp writes list`.
- [ ] **AC4 — Gate 3 (separate plain-language approval).**
  - Automated test `GATE3` proves the consent screen offers phase 2 separately from phase 1 in plain words stating it may change existing notes (with zero forbidden jargon words), a phase-1 grant cannot call phase-2 tools or widen on refresh, and a phase-2 grant may narrow back to phase 1.
- [ ] **AC5 — Gate 4 (immediate revocation and write rate limit).**
  - Automated test `GATE4` proves per-grant write rate limits stop excess phase-2 writes locally without affecting a second grant, and revoking via CLI or `POST /oauth/revoke` stops phase-2 writes at the next request.
- [ ] **AC6 — Gate 5 (misbehaving assistant and firmware boundaries).**
  - Automated test `GATE5` drives a misbehaving assistant against unoffered tools, deletions, made-up names, lower/forged tokens, `acceptBreaking` (blocked locally), and firmware targets with firmware safety both ON and OFF, documenting open firmware questions in Proposed ADR `0008`.

## Concepts touched

None.

## Out of scope

- Turning phase 2 on by default or against a real brain.
- Adding a single-change undo operation to the instance catalog.
- Changing firmware safety rules in `src/operations/catalog/graph/_firmwareSafety.js`.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md`
- Test plan: `engineering-team/stories/mcp-server/8-mcp-server-http-writes-phase-2-gate.test-plan.md`
