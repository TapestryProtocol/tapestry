# ADR 0003: Streamable HTTP transport and OAuth 2.1 sign-in with NIP-07 consent

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
**Date:** 2026-12-19
**Story:** `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md`

## Context

Stories 1 and 2 (`mcp-server/0001`, `0002`) established `clients/mcp` as a transport-agnostic MCP core (`src/server.js`,
`src/mapping.js`, `src/instructions.js`, `src/phases.js`, `src/client.js`) mounted on stdio (`src/stdio.js`). Remote
MCP clients — including web and mobile assistants — cannot spawn a local stdio process and instead speak Streamable HTTP
protected by OAuth 2.1 as specified by the Model Context Protocol Authorization Specification (revision `2026-07-28`),
building on RFC 9728 (OAuth 2.0 Protected Resource Metadata), RFC 8414 (Authorization Server Metadata), RFC 8707
(Resource Indicators), RFC 9207 (Authorization Server Issuer Identification), RFC 7591 (Dynamic Client Registration),
and RFC 7636 (PKCE).

Tapestry instances already authenticate operators using signed kind `22242` Nostr events over a one-time challenge
(`ADR security-auth-exposure/0003`, `clients/cli/src/signin.js`), and the MCP server signs in to its Tapestry instance
using its own agent key via `clients/cli` (`ADR graph-operations-foundation/0006`). For HTTP mode, the MCP server
needs an authentication boundary facing remote MCP clients that:

1. Never exposes the Tapestry instance's session cookie or agent key to MCP clients, and never forwards a client's OAuth
   token to the Tapestry instance (no token passthrough).
2. Lets an instance owner authorize remote MCP clients with their existing Nostr identity (NIP-07 browser extension)
   without deploying a separate identity provider.
3. Reuses the Story 1/2 tool mapping, instructions and `TAPESTRY_MCP_WRITES` gating unchanged.

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Decision 1 — Node HTTP adapter (`@modelcontextprotocol/node` vs hand-written adapter)

- **Option 1A — Use `createMcpHandler` from `@modelcontextprotocol/server@2.6.0` wrapped with `toNodeHandler` from `@modelcontextprotocol/node@2.1.3`.**
  The installed `@modelcontextprotocol/server@2.6.0` package exports `createMcpHandler(factory)` returning a Web-standard
  `{ fetch(Request, { authInfo }), close }` handler that serves both `2026-07-28` modern requests and `2025`-era
  stateless Streamable HTTP requests from one server factory. Its own type documentation
  (`createMcpHandler-*.d.mts`) specifies wrapping the handler with `toNodeHandler` from `@modelcontextprotocol/node`
  when mounting on `node:http`.
  - *Pros:* Uses the SDK's own Node↔Web Request/Response bridge (including SSE streaming, abort propagation and header
    handling); keeps our HTTP router entirely Web-standard (`Request => Promise<Response>`), composing cleanly with
    `@modelcontextprotocol/server`'s `requireBearerAuth` and `oauthMetadataResponse`.
  - *Cons:* Adds one pinned production dependency (`@modelcontextprotocol/node@2.1.3`).
- **Option 1B — Hand-write a Node `IncomingMessage`/`ServerResponse` ↔ Fetch `Request`/`Response` bridge.**
  - *Pros:* Zero extra dependencies.
  - *Cons:* Reimplements streaming SSE backpressure, abort cleanup and multi-value header conversion already provided by
    `@modelcontextprotocol/node`.

### Decision 2 — Authorization Server architecture

- **Option 2A — Embedded OAuth 2.1 Authorization Server inside `clients/mcp` with NIP-07 kind `22242` consent.**
  The MCP server acts as both the Protected Resource (`/mcp`, RFC 9728 metadata) and its own OAuth 2.1 Authorization
  Server (RFC 8414 metadata, `/oauth/register`, `/oauth/authorize`, `/oauth/token`), verifying human consent with a
  single-use kind `22242` Nostr challenge signed via NIP-07.
  - *Pros:* Zero external identity infrastructure required for a personal or team Tapestry box; native Nostr key consent
    consistent with Tapestry's sign-in model (`ADR security-auth-exposure/0003`); full control over audience binding,
    refresh rotation and hash-only storage.
  - *Cons:* Must implement and test every OAuth 2.1 security invariant directly against the MCP `2026-07-28` spec.
- **Option 2B — Delegate OAuth to an external third-party IdP.**
  - *Pros:* Offloads OAuth endpoints.
  - *Cons:* Requires every self-hosted Tapestry operator to run or subscribe to a separate OAuth provider and breaks
    Nostr-native identity.

### Decision 3 — Allowed consent pubkeys default

- **Option 3A — Explicit `TAPESTRY_MCP_ALLOWED_PUBKEYS` (hex or `npub`), defaulting to `caller.pubkey` from `GET /api/tapestry/operations` only when `caller.role === "owner"`.**
  - *Pros:* Works zero-config when an owner runs the HTTP server with their own key, while refusing to start if signed
    in as an admin agent key without `TAPESTRY_MCP_ALLOWED_PUBKEYS` — preventing the agent's own operational key from
    silently becoming an allowed human consent signer.
  - *Cons:* Admin-key deployments must set `TAPESTRY_MCP_ALLOWED_PUBKEYS` explicitly (which is one env var).
- **Option 3B — Default to the agent key's pubkey when signed in as admin.**
  - *Pros:* Fewer required settings.
  - *Cons:* Confuses the machine agent key with the human operator's NIP-07 key; the human cannot sign in with their own
    key and the agent key should never hold consent authority.

### Decision 4 — OAuth state storage and process model

- **Option 4A — Narrow store interface (`OAuthStore`) with one single-process atomic-rename `0600` file implementation (`FileOAuthStore`) storing SHA-256 hashes only.**
  Writes the whole JSON document to a sibling temp file with mode `0600` inside a `0700` directory and atomically renames
  it into place (the pattern of `clients/cli/src/sessions.js`). Only SHA-256 hex digests of authorization codes, access
  tokens, refresh tokens and spent consent event ids are ever stored; plaintext secrets never touch disk.
  - *Pros:* Zero external database dependency; survives restarts of a single server process; unreadable to other local
    users; leaking the store file does not reveal usable Bearer or refresh tokens; clean interface for a future shared
    backend.
  - *Cons:* Single process only (concurrent writers across multiple processes would race on read-modify-write and could
    allow double redemption of an authorization code or refresh token).
- **Option 4B — In-memory only.**
  - *Pros:* Simplest.
  - *Cons:* Restarting the server drops all client registrations, grants and spent-event replay records, forcing every
    client to re-register and re-authorize on every restart.

## Decision

We chose **Options 1A, 2A, 3A and 4A**.

1. **Transport and SDK wiring (`src/http.js`, `@modelcontextprotocol/node@2.1.3`).**
   - `clients/mcp/package.json` pins `"@modelcontextprotocol/node": "2.1.3"` alongside `"@modelcontextprotocol/server": "2.6.0"`.
   - `src/http.js` builds a Web-standard request router composing discovery metadata, OAuth endpoints, Bearer auth
     enforcement and `createMcpHandler(factory)` from `@modelcontextprotocol/server`, then mounts it onto `node:http`
     via `toNodeHandler` from `@modelcontextprotocol/node`.
   - `src/server.js` caches the mapped operations snapshot across per-request factory invocations so HTTP `tools/list`
     refreshes from the instance while `tools/call` for an unoffered tool fails locally (`tool-not-offered`) without
     contacting the instance.
   - `bin/tapestry-mcp.js` stays stdio by default; HTTP mode starts only with `--http` or `TAPESTRY_MCP_TRANSPORT=http`,
     binding `127.0.0.1` by default (`TAPESTRY_MCP_HOST`, `TAPESTRY_MCP_PORT`, `TAPESTRY_MCP_PUBLIC_URL`). Non-loopback
     binds require an explicit `https://` `TAPESTRY_MCP_PUBLIC_URL`.
2. **Discovery and resource protection (MCP `2026-07-28`, RFC 9728, RFC 8414, RFC 8707).**
   - Canonical resource URI is `<publicOrigin>/mcp`; canonical issuer is `<publicOrigin>`.
   - `GET /.well-known/oauth-protected-resource/mcp` (and `/.well-known/oauth-protected-resource`) returns RFC 9728
     metadata with `resource`, `authorization_servers: [<publicOrigin>]`, `bearer_methods_supported: ["header"]`, and
     `scopes_supported: ["mcp"]` (omitting `offline_access` from Protected Resource Metadata as recommended by MCP
     `2026-07-28` so clients discover `offline_access` from AS metadata).
   - `GET /.well-known/oauth-authorization-server` returns RFC 8414 metadata advertising `S256` PKCE,
     `token_endpoint_auth_methods_supported: ["none"]`, `scopes_supported: ["mcp", "offline_access"]`,
     `client_id_metadata_document_supported: true`, `authorization_response_iss_parameter_supported: true`, and
     `/oauth/register`, `/oauth/authorize`, `/oauth/token`.
   - Every `/mcp` request validates `Host` (DNS rebinding guard) and enforces Bearer authentication via
     `requireBearerAuth` + explicit audience verification against `<publicOrigin>/mcp`. Unauthorized requests receive
     `401` with `WWW-Authenticate: Bearer … resource_metadata="<publicOrigin>/.well-known/oauth-protected-resource/mcp"`.
3. **Client registration and Client ID Metadata Documents.**
   - `POST /oauth/register` implements RFC 7591 for public clients (`token_endpoint_auth_method: "none"`), validating
     every `redirect_uri` (forbidding fragments and unsafe schemes such as `javascript:`/`data:`).
   - URL-formatted `client_id` values (`https://` with non-root path, no traversal segments, no userinfo, no fragment)
     are fetched with `redirect: "error"`, 5 s timeout, 16 KiB size cap, DNS/IP SSRF filtering rejecting private and
     special-purpose ranges by default (loopback allowed only when `TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA=1` is
     set for local tests), and strict JSON validation (`doc.client_id === client_id`, non-empty `client_name` and
     `redirect_uris`, no symmetric client auth).
4. **Authorization, PKCE, RFC 9207 `iss` and NIP-07 consent.**
   - `GET /oauth/authorize` validates `client_id` and exact `redirect_uri` membership first; any failure returns `400`
     directly without redirecting. Subsequent parameter errors (`unsupported_response_type`, missing/non-`S256` PKCE,
     invalid `resource` -> `invalid_target`, invalid `scope`) redirect to `redirect_uri` carrying `iss=<issuer>` and
     `state`.
   - Consent renders an HTML page (`Cache-Control: no-store`, `X-Frame-Options: DENY`) naming the client, redirect host
     (with an extra notice for loopback redirects), resource and scopes, with a one-time random challenge signed via
     NIP-07 (`kind: 22242`, `content: "Tapestry authentication"`, `tags: [["challenge", <challenge>]]`).
   - `POST /oauth/authorize` verifies the JSON-round-tripped event via `nostr-tools/pure`'s `verifyEvent` (loaded from
     `clients/cli`'s installed `nostr-tools` with zero added crypto packages), exact kind `22242`, exact content,
     constant-time challenge match, ±600 s freshness window, allowed pubkey membership, single-use challenge deletion,
     and persisted spent-event-id hash check so replaying any signed consent event is refused.
5. **Tokens, refresh rotation, hash-only `0600` store and no token passthrough.**
   - Access tokens are 32-byte random opaque tokens with short TTL (default `3600` s), bound in storage to `resource`,
     `issuer`, `clientId`, `scope`, `pubkey`, `grantId` and `expiresAt`.
   - Refresh tokens rotate on every `grant_type=refresh_token` exchange; presenting a rotated or revoked refresh token
     (or replaying a used authorization code) revokes the entire `grantId` (all its access and refresh tokens).
   - `FileOAuthStore` persists only SHA-256 hex digests of codes, tokens and spent event ids at
     `<TAPESTRY_HOME>/mcp-oauth.json` (`0600` atomic write inside `0700` dir).
   - Client Bearer tokens are never sent to the Tapestry instance; upstream calls always use `createTapestryClient`
     (which signs in with the server's own agent key via `clients/cli`).

## Decisions for the owner

1. **The server is its own authorization server** (Decision 2), with a NIP-07 consent page, rather than delegating to
   an outside identity provider.
2. **Who may consent** (Decision 3). By default only the instance's owner, read from the operations list when the
   server signs in as the owner; signed in as an admin, `TAPESTRY_MCP_ALLOWED_PUBKEYS` is required.
3. **Token lifetimes** (Decision 5): access tokens one hour, refresh tokens 30 days, rotated on use, each overridable.
4. **One process per instance.** The OAuth store is a single-process file; a second replica needs the shared store
   named under Consequences.

## Consequences

- **What this enables:** Remote MCP clients supporting MCP `2026-07-28` or `2025` Streamable HTTP can discover,
  register (or present a Client ID Metadata Document), complete PKCE `S256` + NIP-07 consent, obtain audience-bound
  tokens with rotating refresh tokens, and call the instance's offered tools over `/mcp` without exposing the instance's
  agent key or session cookie.
- **What this constrains:**
  - Single-process deployment only: running two `tapestry-mcp --http` processes against the same `mcp-oauth.json` file
    is unsafe because read-modify-write file replacement does not provide cross-process compare-and-swap for single-use
    authorization codes, rotating refresh tokens or spent consent events.
  - **What a second replica would need:** Replace `FileOAuthStore` behind the `OAuthStore` interface with a shared
    transactional store (such as Redis with Lua/atomic scripts or PostgreSQL with row-level locks / `UPDATE … WHERE
    used = false RETURNING *`) holding registered clients, single-use authorization codes, pending challenges,
    token hashes, grant revocation state and spent consent event ids, plus a shared `ServerEventBus` if subscriptions
    are enabled later.
  - Client-side write gating (`TAPESTRY_MCP_WRITES`) remains unchanged from Story 2 until instance-side roles (Story 4)
    are adopted.
- **New debt and stopgaps:**
  - **Stopgap — single-process file OAuth store (`clients/mcp/src/oauth/store.js`):** Appropriate for a single-box
    Tapestry deployment; replaced behind `OAuthStore` by a shared transactional backend if multi-replica serving is ever
    needed.
  - **Stopgap — in-memory pending authorization challenges:** Pending consent requests live in process memory (TTL 5
    minutes) rather than on disk; a server restart during an in-flight browser consent requires refreshing the authorize
    URL.
- **Firmware reinstall required?** No: no concept definitions change.

## Implementation notes

- **Dependency added (`clients/mcp/package.json`):** `"@modelcontextprotocol/node": "2.1.3"` (exact pin, lockfile updated).
- **New modules (`clients/mcp/src/`):**
  - `src/oauth/crypto.js` — random token generation, `sha256Hex`, `sha256Base64Url`, constant-time equality, PKCE `S256`
    verifier.
  - `src/oauth/store.js` — `OAuthStore` interface and atomic-rename `0600` hash-only `FileOAuthStore`.
  - `src/oauth/metadata.js` — RFC 9728 Protected Resource Metadata and RFC 8414 Authorization Server Metadata builders and
    endpoint handlers.
  - `src/oauth/clients.js` — RFC 7591 dynamic registration, Client ID Metadata Document fetcher with SSRF/redirect/size
    guards, and exact `redirect_uri` validation.
  - `src/oauth/consent.js` — HTML consent page rendering, NIP-07 client-side signing script, and kind `22242` event
    verification + allowed-pubkey + single-use replay enforcement.
  - `src/oauth/tokens.js` — authorization code issuance/exchange, access token issuance/audience verification, refresh
    token rotation and reuse-triggered grant revocation.
  - `src/oauth/router.js` — `/oauth/register`, `/oauth/authorize` (`GET`/`POST`), `/oauth/token` Web-standard handlers.
  - `src/http.js` — `startHttpServer(...)` composing Host validation, metadata routes, OAuth router, `requireBearerAuth`
    and `createMcpHandler` mounted on `node:http` via `@modelcontextprotocol/node`'s `toNodeHandler`.
- **Changed files:**
  - `clients/mcp/src/http-config.js` (new) — the HTTP transport's settings: bind host/port, `TAPESTRY_MCP_PUBLIC_URL`,
    `TAPESTRY_MCP_ALLOWED_PUBKEYS`, `TAPESTRY_MCP_OAUTH_STORE`, TTL overrides and loopback CIMD test flag. Kept out of
    `config.js`, which reads only the transport and the write policy and passes `--host`, `--port` and `--public-url` on,
    so the transport and its settings are replaced together. The writes note moved to `instructions.js`.
  - `clients/mcp/src/server.js` — factory-level cached operations snapshot refreshed on `tools/list` so per-request HTTP
    `tools/call` for unoffered tools never hits the instance.
  - `clients/mcp/bin/tapestry-mcp.js` — dispatches stdio (default) vs HTTP (`--http` / `TAPESTRY_MCP_TRANSPORT=http`).
  - `clients/mcp/README.md` & `docs/STACK.md` — documents HTTP mode, OAuth 2.1 endpoints, NIP-07 consent and settings.
- **New test suite:** `test/mcp-server-http.test.js` (registered in `test/registry.js`), test plan in
  `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md`.
