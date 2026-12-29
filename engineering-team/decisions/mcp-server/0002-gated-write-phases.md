# ADR 0002: Gated write phases in the MCP server

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
**Date:** 2026-12-19
**Story:** `engineering-team/stories/mcp-server/2-mcp-server-writes.md`

## Context

Story 1 (`mcp-server` #1, ADR `mcp-server/0001`) keeps all writes off in `clients/mcp` via a client-side read-only
filter. The instance's catalog declares 39 `write` operations across `graph`, `rules`, `import`, `export` and
`lifecycle`, 34 of which are open to admins. Exposing all 34 writes at once gives an assistant broad destructive and
schema-altering powers (`delete-node`, `delete-concept`, `set-schema`, `batch`, `export nostr`, `lifecycle backup`).

Instead, we want opt-in, monotonically layered write phases behind an environment setting (`TAPESTRY_MCP_WRITES`),
keeping writes off by default and preserving ADR 0001 Decision 1 (the server defines no operation logic — phase tables
name operations solely to filter them) and Decision 6 (never-offered exclusions cannot be overridden by any phase).

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Option A — Named phases in one pure module (`TAPESTRY_MCP_WRITES=off|phase-1|phase-2`), tested against the real catalog

A single module (`clients/mcp/src/phases.js`) defines the exact phase lists:
- `off` (default when unset): no writes;
- `phase-1`: `graph create-element`, `graph add-relationship`;
- `phase-2`: `phase-1` plus `graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property`.

Any other value stops the server at startup with exit code 2 and a plain message on stderr. `isNeverOffered` runs
before any phase check so `owner-only`, `lifecycle` and delete-like operations remain unreachable under every setting.

- *Pros:* Small, reviewable surface; impossible to typo an operation name silently; a test pins every phase entry to a
  real `write` in `src/operations/catalog`; easy to extend or retire when instance-side capability scopes exist.
- *Cons:* Adding another write requires updating `phases.js` (intentional — widening write access is a reviewed change).

### Option B — Free-form comma-separated list of operation names (`TAPESTRY_MCP_ALLOW_WRITES=graph/create-element,…`)

- *Pros:* Operators can pick any subset without editing code.
- *Cons:* Easy to misconfigure (typos or accidentally enabling high-impact writes such as `set-schema` or `export nostr`),
  and hard to audit or summarize cleanly in generated instructions.

### Option C — Single boolean (`TAPESTRY_MCP_WRITES=true`) exposing all non-excluded writes

- *Pros:* Simplest switch.
- *Cons:* Bundles element creation with `create-concept`, `set-schema`, `batch`, `import nostr` and `export nostr`,
  removing the staged rollout.

## Decision

We chose **Option A** (default).

1. **Single phase-table module (`clients/mcp/src/phases.js`).** Exports `WRITE_PHASES`, `VALID_WRITE_PHASES` and
   `resolveWritePhase(raw)`. Unset or `'off'` resolves to `{ phase: 'off', allowedWrites: new Set() }`.
   `'phase-1'` and `'phase-2'` resolve to frozen sets of `<group> <name>` entries (`phase-2` is a strict superset of
   `phase-1`). Any other value, an empty one or a name every object carries (`toString`) included, throws an error naming the invalid value and listing `off`, `phase-1`, `phase-2`, which
   stops `tapestry-mcp` at startup before connecting to any transport or instance.
2. **Never-offered precedence (ADR 0001 Decision 6).** `isOperationOffered(op, policy)` always evaluates
   `isNeverOffered(op)` first. Even if a future edit or custom policy passed an owner-only, `lifecycle` or delete-like
   operation in `allowedWrites`, it is still excluded.
3. **Missing configured writes.** `mapOperationsToTools(operations, policy)` computes `missingWrites`: any
   `<group> <name>` in `policy.allowedWrites` not listed by the instance. Those operations are left out of `tools/list`,
   and `src/server.js` records each missing name in a per-server `Set` so stderr warns exactly once per missing write
   (never repeating on subsequent `tools/list` refreshes).
4. **Unoffered tool calls.** `tools/call` checks `state.byName` (which contains only tools offered under the active
   phase and current instance list). Any call to an unoffered tool — including a write from a higher phase or a stale
   cached tool name — returns an MCP tool error (`isError: true`, code `tool-not-offered`) and never reaches the
   instance.
5. **Instructions and documentation.** `src/server.js` passes a `writesNote` naming the active phase and the actually
   offered write tool names into `buildInstructions`, so both the header note and the generated `SKILL.md` jobs table
   (`Make` / `Change` rows) reflect exactly which writes are on. `clients/mcp/README.md` documents `TAPESTRY_MCP_WRITES`
   and each phase.

## Decisions for the owner

1. **The phase roster.** Phase 1 is `graph create-element` and `graph add-relationship`; phase 2 adds `graph update-node`,
   `graph add-to-concept`, `graph add-property` and `graph update-property`. Phase 2's writes change what is already
   there, so a wrong call can overwrite a value; that is why it is a separate step.
2. **Phases live in the server, not the instance.** The instance admits every `owner-and-admins` write for an admin
   key, so the phases are a client-side limit, not a boundary. Story 4's read-only role is the first instance-side
   step; per-key write scopes would be a later one.
3. **An empty value is refused**, not read as `off`, so a client config that sets the variable to nothing fails at
   start rather than silently.

## Consequences

- **What this enables:** Owners can keep MCP assistants strictly read-only by default, then opt into `phase-1` (adding
  elements and relationships) or `phase-2` (updating nodes, adding concept memberships and editing properties) without
  exposing deletes, lifecycle or owner-only operations.
- **What this constrains:** Any rename or removal of one of the six phase operations in `src/operations/catalog/`
  immediately fails `test/mcp-server.test.js` (`W5`), preventing silent drift.
- **New debt and stopgaps:**
  - **Stopgap — client-side write phase gating (`clients/mcp/src/phases.js`, `mapping.js`):** Like Story 1's read-only
    filter, phase gating is enforced in the MCP server while the instance itself still authorizes the underlying admin
    key for all `owner-and-admins` writes. Replaced for read-only deployments by Story 4's instance-side read-only role,
    and eventually by finer-grained instance write scopes if the maintainers adopt them.
- **Firmware reinstall required?** No: no concept definitions change.

## Implementation notes

- **New file:** `clients/mcp/src/phases.js` — `WRITE_PHASES`, `VALID_WRITE_PHASES`, `resolveWritePhase(raw)`. Pure data
  and validation; imports nothing.
- **Changed files:**
  - `clients/mcp/src/config.js` — reads `env.TAPESTRY_MCP_WRITES` via `resolveWritePhase`, builds `policy` and default
    `writesNote`.
  - `clients/mcp/src/mapping.js` — `mapOperationsToTools` also returns `missingWrites` (sorted list of `<group> <name>`
    entries in `policy.allowedWrites` absent from `operations`).
  - `clients/mcp/src/server.js` — logs each entry of `missingWrites` once via `onWarning`, and formats `writesNote`
    naming the active phase and the offered write tool names.
  - `clients/mcp/README.md` — documents `TAPESTRY_MCP_WRITES`, `off`, `phase-1` and `phase-2`.
  - `docs/STACK.md` — updates the `clients/mcp` bullet in Layer 3 to note opt-in gated write phases (`TAPESTRY_MCP_WRITES`,
    off by default).
- **For the Tester (Phase 3):**
  - `engineering-team/stories/mcp-server/2-mcp-server-writes.test-plan.md`
  - Extend `test/mcp-server.test.js` with `W1`–`W10` covering default-off, invalid setting startup failure, `phase-1`
    and `phase-2` on the real catalog (owner and admin), `phases.js` catalog validation, executing writes via fixture
    operations (including typed JSON bodies and write refusals), missing-write stderr warning once, never-offered
    enforcement across all phases, refusal of unoffered calls without reaching the instance, and instructions/README
    parity.

## Out of scope

- Remote HTTP write policies and per-grant approval (see Proposed Amendment 1 below and Proposed ADR `mcp-server/0007`).

## Amendment 1 (2026-12-22, Proposed — HTTP phase-1 roster)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own.

Over Streamable HTTP (`--http`), Proposed ADR `mcp-server/0007` adds a separate `HTTP_WRITE_PHASES` table in `clients/mcp/src/phases.js` where HTTP `phase-1` lists `graph create-element`, `graph add-relationship`, and `graph create-concept` (and refuses `tolerate` on `graph create-element`). Stdio `WRITE_PHASES` stays unchanged here (`graph create-element` and `graph add-relationship` in `phase-1`) until the maintainers rule on whether stdio should follow.

- Deletes, `lifecycle`, `import`, `export` writes, or `owner-only` operations.
- Streamable HTTP and OAuth (Story 3).
- Instance-side role or scope changes (Story 4).

## Amendment 2 (2026-12-29, Proposed — stdio phase-1 adds two writes)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own. One owner decided it on 2026-12-29. The second maintainer has not been asked yet.

Stdio `phase-1` also offers `graph create-concept` and `graph create-set`, and so does stdio `phase-2`, which includes it. Both only add: neither changes or removes what is already there. This answers, for stdio, the question Amendment 1 left open. HTTP's lists don't change: `graph create-set` over HTTP needs a rule in the firmware guard first.
