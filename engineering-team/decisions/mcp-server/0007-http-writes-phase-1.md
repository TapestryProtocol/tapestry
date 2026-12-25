# ADR 0007: Phase 1 writes over HTTP in the MCP server

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
**Date:** 2026-12-22
**Story:** `engineering-team/stories/mcp-server/7-mcp-server-http-writes-phase-1.md`

## Context

ADRs `mcp-server/0003` and `mcp-server/0006` left all remote HTTP writes refused at startup (`TAPESTRY_MCP_WRITES` had to be unset or `off`). Remote MCP assistants can now pair a browser, authenticate over OAuth 2.1 with NIP-07 consent, and read the graph, but cannot add notes, links, or categories over the web.

Enabling additive, non-destructive writes (`phase-1`) over HTTP requires five controls that stdio did not need:

1. **Per-grant write approval:** turning `TAPESTRY_MCP_WRITES=phase-1` on for the HTTP server must not silently grant writing to every connected client or pre-existing grant; the owner must explicitly approve writing separately from reading on a plain-language screen.
2. **Additive scope with no schema misfits:** HTTP phase 1 includes `graph create-element`, `graph add-relationship`, and `graph create-concept` (none changes or deletes existing nodes or links, even when repeated), and refuses the `tolerate` input on `graph create-element` so remote additions remain rule-clean.
3. **Attribution audit log:** every remote call executes as the server's one Tapestry instance key (ADR `0003` Decision 1), so the instance's `GraphChange` history alone cannot identify which OAuth approval or assistant made a write.
4. **Per-grant write rate limit:** `/mcp` calls previously had no write rate limit (ADR `0006` Decision 4).
5. **Plain-language screens:** human-facing approval, pairing, and error pages should avoid protocol jargon (`nostr`, `key`, `sign`, `grant`, `scope`, `concept`) wherever plain words exist.

Phase 2 writes (operations that modify existing nodes or properties) remain refused at startup over HTTP unless `TAPESTRY_MCP_HTTP_PHASE_2=on` (Proposed ADR `mcp-server/0008`).

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### 1. HTTP phase-1 roster vs stdio phase-1 roster

- **Option 1A (chosen):** Keep `WRITE_PHASES` in `clients/mcp/src/phases.js` unchanged for stdio (`graph create-element`, `graph add-relationship`, pinned by `W5` in `test/mcp-server.test.js`) and add `HTTP_WRITE_PHASES` where HTTP `phase-1` lists `graph create-element`, `graph add-relationship`, and `graph create-concept`. Leave to the maintainers whether stdio `phase-1` should later add `graph create-concept` so the two lists stay unified.
- **Option 1B:** Change `WRITE_PHASES['phase-1']` for both transports at once. Rejected here because stdio's phase-1 roster was already pinned in Story 2 and maintainers should decide explicitly whether stdio should follow.

### 2. Per-grant write approval

- **Option 2A (chosen):** Advertise `mcp:write:phase-1` in PRM and AS metadata only when the server runs with `TAPESTRY_MCP_WRITES=phase-1`. On `GET /oauth/authorize`, render reading as the base access and a separate, **unchecked-by-default** opt-in checkbox for adding new notes, links, and categories. Generate two exact approval texts (`contentByMode.off` and `contentByMode['phase-1']`), bind `approved_writes` (`'off'` or `'phase-1'`) inside the signed NIP-98 JSON body and event `content`, record `writes` on the auth code, grant, and access token, and enforce the intersection of `serverPolicy ∩ grantWrites ∩ tokenScopes` on `initialize`, `tools/list`, and `tools/call`.
- **Option 2B:** Rely solely on OAuth `scope=mcp:write:phase-1` requested by the client with no separate unchecked control on the consent page. Rejected because clients may request every advertised scope automatically; the owner must explicitly opt into writes on the screen itself, and leaving the box unchecked must narrow a client's write request down to read-only.

### 3. Write audit log

- **Option 3A (chosen):** Define a narrow replaceable `WriteAuditLog` interface (`preflight`, `begin`, `record`, `list`) in `clients/mcp/src/oauth/write-audit.js` with a single-host `0600` append-only JSONL implementation (`FileWriteAuditLog`, default path `<store>.writes.jsonl`, overridable via `TAPESTRY_MCP_WRITE_AUDIT_LOG`) readable via `tapestry-mcp writes list [--json] [--grant <id>] [--limit <n>]`. Each line records `at`, `grantId`, `clientId`, `clientName`, `pubkey`, `operation`, `tool`, `outcome`, `changeId`, `changeAt`, `status`, `ok` (and `errorCode` on refusal), linking directly to the matching `GraphChange` entry in `graph history` without storing tokens or raw note text.
  - **Before the write reaches the instance:** `preflight()` verifies the audit log file can be opened for append (`0600`); if not, the write is refused (`audit-unavailable`) without contacting the instance.
  - **If the write succeeds on the instance and saving the audit record still fails** (for example, disk full or permissions changed between `preflight()` and `record()`): the graph change is already committed on the instance, so the server does not lie to the assistant or hide the committed `changeId`. It catches the write error, emits a structured fallback audit record to `onError` (`stderr`) with all attribution fields and zero secrets/tokens, and returns the instance's committed answer.
- **Option 3B:** Store audit entries inside `mcp-oauth.json`. Rejected because `mcp-oauth.json` is rewritten whole on every OAuth mutation and bounded by caps, whereas an append-only JSONL file keeps history across grant revocations without bloating OAuth state.

### 4. Per-grant write rate limit

- **Option 4A (chosen):** Add `TAPESTRY_MCP_WRITE_RATE_LIMIT` (whole number ≥ 1 writes per minute per grant, default **`30`**), enforced per `grant:<id>` in an isolated owner bucket before calling the instance (`rate-limited` MCP tool error; reads are never counted against the write limit and a second grant is unaffected).
  - **Why default 30/min:** An assistant organizing notes over the web commonly creates 1–3 elements and 1–2 links per note, or bursts 15–25 additions in a minute while ingesting a short batch. Thirty writes per minute lets normal note creation proceed without artificial stalls while bounding a runaway loop or misbehaving client to at most 30 additions per minute so the owner can notice and revoke.

## Decision

We adopt **Options 1A, 2A, 3A, and 4A**:

1. **Off by default (`clients/mcp/src/phases.js`, `config.js`).** Unset or `TAPESTRY_MCP_WRITES=off` behaves identically to Story 3: zero write tools, no `mcp:write:phase-1` scope advertised, no write opt-in on the consent screen. `TAPESTRY_MCP_WRITES=phase-2` is refused at startup over HTTP unless `TAPESTRY_MCP_HTTP_PHASE_2=on` (Proposed ADR `mcp-server/0008`).
2. **HTTP phase-1 roster, `tolerate` and `ruling` limits, and startup admin check (`phases.js`, `mapping.js`, `server.js`, `http.js`).**
   - `TAPESTRY_MCP_WRITES=phase-1` over HTTP enables `graph create-element`, `graph add-relationship`, and `graph create-concept`.
   - `HTTP_DISALLOWED_INPUTS` omits `tolerate` on `graph create-element` and `ruling` on all HTTP write tools from `inputSchema` and refuses calls supplying them (`code: 'input-not-allowed'`) before reaching the instance. Both are named limits that can be opened later; stdio remains unchanged.
   - Whenever HTTP writing is enabled (`phase-1` or `phase-2`), `verifyAdminWriteRole` (`clients/mcp/src/caller-role.js`) checks `GET /api/tapestry/operations` at startup and again fresh before every remote HTTP write (after input checks, rate limiting, the firmware guard, and audit preflight, followed by the final install-state read immediately before `begin` and send, with no cache and a 15-second cap), admitting only an `admin` key held by `src/operations/protected.js`. Owner, plain member (classified by structured `403` refusal rather than message text), local, unknown roles, and an unreachable instance stop startup before listening; after startup, any role change or unreadable role refuses the write (`caller-role-not-allowed` or `caller-role-unavailable`) and records it in the audit log while keeping the server up and serving reads. `createTapestryMcpFactory` requires `verifyWriteCallerRole`, `firmwareGuard`, and `writeAudit` whenever `requireAuth` is enabled with writes on. With writing `off`, startup is unchanged.
   - In HTTP mode (`requireAuth: true`), `server.js`'s `policyForCaller` fails closed (zero tools offered) if caller auth info is absent.
3. **Separate approval and per-grant enforcement (`oauth/metadata.js`, `consent.js`, `router.js`, `tokens.js`, `server.js`, `http.js`, `grants.js`).**
   - Consent page presents reading first and a separate unchecked-by-default checkbox for adding new notes, links, and categories.
   - `verifyApproval` checks `approved_writes` against `entry.offeredWrites` and requires the NIP-98 signature's `content` to match `contentByMode[approvedWrites]` verbatim.
   - Grants record `writes` (`'off'` or `'phase-1'`). Pre-existing grants from older stores (missing `writes`) evaluate strictly to `'off'`. Refreshing a reading grant can never widen to `mcp:write:phase-1` (`invalid_scope`); refreshing a writing grant may narrow to read-only (`scope=mcp`).
   - `server.js` computes the caller's effective policy from `authInfo` (passed via `AsyncLocalStorage` and `extra.authInfo`) for `initialize` instructions, `tools/list`, and `tools/call`. A reading grant sees zero write tools and any call to a write tool is refused (`tool-not-offered`) without reaching the instance.
   - Revoking a grant (`tapestry-mcp grants revoke <id>` or `POST /oauth/revoke`) stops writes at the next request.
4. **Write-ahead audit log and shared owner view (`oauth/write-audit.js`, `oauth/fs-private.js`, `oauth/owner-view.js`, `oauth/plain-words.js`, `writes.js`, `grants.js`, `pair.js`, `http-config.js`).**
   - `WRITE_AUDIT_METHODS` requires `preflight`, `begin`, `record`, and `list`; a replacement audit log missing `begin` stops the server at startup.
   - Every remote write preflights the audit log and appends a write-ahead pending entry (`writeId`, `outcome: 'unknown'`) BEFORE sending the call to the instance. `appendJsonLine` writes in a loop checking that every byte of the line is written (throwing before the write leaves if a short write occurs) and forces the line to disk with `fsyncSync` so a power cut or OS crash cannot lose the write-ahead entry (a negligible per-write flush cost at the default 30 writes/minute cap).
   - Completion outcomes distinguish `not-sent` (nothing listening during TCP connect or DNS name lookup, operations list unloaded before a write, or sign-in refused before the write left; assistant told nothing changed), `refused` (only an error whose HTTP status and code are explicitly declared in the operation's `refusals` list, with two named exceptions — an HTTP redirect and `413` too large — which are turned away before the request is processed; assistant told nothing changed), and `unknown` (any connection drop after the request left, timeout, non-JSON answer, `200` answer lacking `success: true`, or any undeclared HTTP error response from the instance or a proxy/gateway whatever its status or body; assistant receives `outcome-unknown`). Assistant-facing errors — including `outcome-unknown`, `audit-unavailable`, `not-sent`, `instance-unavailable`, `tools/list` errors, read `call-failed` errors, and undeclared read errors (including `500 failed`) — omit internal addresses, file paths, and upstream bodies, sending details to server stderr via `onError`.
   - Local refusals on remote writes are also appended to the write audit log with `outcome: 'refused'`, attribution fields, timestamp, and `errorCode` (`input-not-allowed`, `invalid-input-type`, `unknown-input`, `rate-limited`, `caller-role-not-allowed`, `caller-role-unavailable`, `firmware-locked`, `firmware-install-running`, `firmware-check-unavailable`). To prevent repeated refusals from growing the log without bound, `server.js` records at most **1 `rate-limited` entry** and at most **10 pre-rate-limit refused-input or unloaded-operations entries** (`input-not-allowed`, `invalid-input-type`, `unknown-input`, or `instance-unavailable`) per approval per 60-second window (each in-memory tracker capped at 500 approvals).
   - Reading (`readWriteAuditLog`) folds lines sharing a `writeId` into one logical entry so every sent write appears once, skips damaged lines while reporting their 1-based line numbers (leaving exit code `1` on `writes list` vs `0` clean and `2` unreadable/usage), and starts new appends on a fresh line whenever the existing file does not end with a newline. `writes list` formats outcomes through the shared `formatWriteOutcomePlain` helper so unknown outcomes display `outcome unknown` and `change not known` while `no change` appears only where certain (`--json` stays raw).
   - Both `FileOAuthStore` and `FileWriteAuditLog` share `ensurePrivateDir` (`oauth/fs-private.js`), which sets mode `0700` only on directories it creates itself, leaving pre-existing shared folders' permissions unchanged while keeping store and audit files mode `0600`.
   - `writes list`, `grants list`, and `pair list` read through the shared `owner-view` interface (`createFileOwnerView` / `createLiveOwnerView`) and sanitize caller-chosen names for human display with the approval page's `sanitizeClientNameForDisplay` (keeping stored values and `--json` raw).
5. **Per-grant sliding-window write rate limit (`http-config.js`, `oauth/limits.js`, `server.js`, `http.js`).**
   - `TAPESTRY_MCP_WRITE_RATE_LIMIT` defaults to `30` writes per grant in any 60-second sliding window (`createSlidingWindowLimiter`), allowing at most the configured count in any 60 seconds (including the first 60 seconds) and refusing excess writes (`rate-limited`) locally without hitting the instance. OAuth sign-in route token buckets remain unchanged.
6. **Plain-language human screens (`oauth/consent.js`, `oauth/pairing.js`, `oauth/router.js`).**
   - Every human-facing approval and pairing screen and error message (HTML and JSON) uses plain words without `nostr`, `key`, `sign`, `grant`, `scope`, `concept`, `NIP-98`, or `pubkey`, including `"Confirm this only on <origin>."` and `"This account is not the owner of this brain."`. The browser extension's own confirmation dialog is outside the server's control.

## Decisions for the owner

1. **Should stdio `phase-1` follow HTTP `phase-1` by adding `graph create-concept`?** Keeping two lists under one phase name (`phase-1`) risks drift; today stdio keeps two writes to preserve Story 2 (`W5`) while HTTP has three.
2. **Keeping `tolerate` closed on `graph create-element` over HTTP in phase 1.** Can be opened later by removing the entry from `HTTP_DISALLOWED_INPUTS`.
3. **Default write rate limit of `30` writes/min/grant** and `FileWriteAuditLog` post-commit stderr fallback behavior.

## Consequences

- **What this enables:** Operators can opt a single HTTP MCP server into additive phase-1 writes (`TAPESTRY_MCP_WRITES=phase-1`), approve writing per assistant independently of reading, audit every remote write back to the instance's `GraphChange` entry, rate-limit writes per grant, and revoke writing grants immediately.
- **What this constrains:**
  - `TAPESTRY_MCP_WRITES=off` (default) remains strictly read-only on `staging`.
  - Phase 2 (operations that alter existing nodes or properties) stays refused at startup over HTTP.
  - Existing grants created before this change stay read-only until the user completes a fresh approval that checks the write box.
- **New debt and stopgaps:**
  - **Stopgap — two `phase-1` lists (`WRITE_PHASES` vs `HTTP_WRITE_PHASES` in `clients/mcp/src/phases.js`):** Replaced once maintainers decide whether stdio `phase-1` adds `graph create-concept`.
  - **Stopgap — single-host `FileWriteAuditLog` (`clients/mcp/src/oauth/write-audit.js`):** Replaced behind the `WriteAuditLog` interface by a shared store if multi-replica serving is adopted, or superseded by instance-level attribution once the instance supports per-client identities instead of one shared admin key.
  - **Stopgap — client-side `tolerate` refusal (`HTTP_DISALLOWED_INPUTS`) and write phase gating:** Enforced in `clients/mcp` while the underlying instance key remains an admin; superseded if instance-side fine-grained write scopes are introduced.
  - **Stopgap — NIP-07 browser extension for owner confirmation:** Remains required until a browser-native signing alternative is adopted.
- **Firmware reinstall required?** No.
