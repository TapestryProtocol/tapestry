# Story 3: Streamable HTTP transport with OAuth 2.1 and NIP-07 consent

**Status:** Draft
**Created:** 2026-12-19
**Type:** Feature

## Background

Stories 1 and 2 (`mcp-server` #1 and #2, ADRs `mcp-server/0001` and `0002`) deliver `clients/mcp` over stdio for local
desktop clients. Remote MCP clients — including web assistants and mobile apps — connect over Streamable HTTP instead of
spawning a local stdio process.

Because a remote MCP endpoint must authenticate callers before forwarding operations to a Tapestry instance, Story 3
adds Streamable HTTP at `/mcp` and embeds an OAuth 2.1 Authorization Server conforming to the MCP Authorization
Specification (revision `2026-07-28`). A human authorizes a client once through a browser consent page by signing a
one-time kind `22242` Nostr challenge with a NIP-07 extension; the server verifies the signature against its allowed
pubkeys, issues audience-bound short-lived access tokens and rotating refresh tokens, and signs in to the Tapestry
instance solely with its own agent key through `clients/cli` — never passing a client's OAuth token to the instance.

This story delivers code and loopback tests only: no reverse proxy, tunnel, DNS domain, TLS termination or production
deployment manifest is included.

## User-facing description

As an instance owner connecting a remote MCP client over HTTP, I want `tapestry-mcp` to expose `/mcp` behind standard
MCP OAuth 2.1 discovery, PKCE S256, Client ID Metadata Documents and dynamic client registration, and let me approve
each client by signing a one-time challenge with my Nostr key in a NIP-07 extension, so that only clients I explicitly
approve can call my instance's MCP tools.

As a security reviewer, I want every OAuth gate — Protected Resource Metadata, `WWW-Authenticate` challenges, exact
redirect URI matching, mandatory `S256` PKCE, `resource` audience binding, rotating refresh tokens with reuse detection,
single-use consent signatures, hash-only `0600` storage, and strict no-token-passthrough — enforced in code and proven
from outside over loopback HTTP.

## Acceptance criteria

- [ ] **AC1 — Streamable HTTP at `/mcp` reusing the Story 1/2 core unchanged.**
  - `tapestry-mcp` continues to run stdio by default; HTTP mode starts only when explicitly selected (`--http` or
    `TAPESTRY_MCP_TRANSPORT=http`), binding `127.0.0.1` by default.
  - Streamable HTTP serves MCP at `/mcp` using `@modelcontextprotocol/server`'s `createMcpHandler` over the same
    transport-agnostic factory (`src/server.js`), pure mapping (`src/mapping.js`), generated instructions
    (`src/instructions.js`), and `TAPESTRY_MCP_WRITES` gating (`src/phases.js`) from Stories 1 and 2.
  - `src/http.js` imports nothing from `src/stdio.js`, and `src/server.js` remains free of transport code.
- [ ] **AC2 — Discovery metadata (RFC 9728 and RFC 8414) and 401 Bearer challenges.**
  - Any request to `/mcp` without a valid Bearer token receives HTTP `401` with
    `WWW-Authenticate: Bearer … resource_metadata="<publicOrigin>/.well-known/oauth-protected-resource/mcp"`.
  - `GET /.well-known/oauth-protected-resource/mcp` (and `/.well-known/oauth-protected-resource`) returns RFC 9728
    Protected Resource Metadata naming `resource` (`<publicOrigin>/mcp`), `authorization_servers` (`[<publicOrigin>]`),
    `bearer_methods_supported: ["header"]`, and `scopes_supported: ["mcp"]` (without `offline_access`).
  - `GET /.well-known/oauth-authorization-server` returns RFC 8414 metadata advertising `issuer`,
    `authorization_endpoint`, `token_endpoint`, `registration_endpoint`, `response_types_supported: ["code"]`,
    `grant_types_supported: ["authorization_code", "refresh_token"]`, `token_endpoint_auth_methods_supported: ["none"]`,
    `code_challenge_methods_supported: ["S256"]`, `scopes_supported: ["mcp", "offline_access"]`,
    `client_id_metadata_document_supported: true`, and `authorization_response_iss_parameter_supported: true`.
- [ ] **AC3 — Client ID Metadata Documents, dynamic registration (RFC 7591), exact redirects and mandatory PKCE S256.**
  - `POST /oauth/register` registers public (`token_endpoint_auth_method: "none"`) clients with validated
    `redirect_uris` and returns an opaque `client_id`.
  - URL-formatted `client_id` values (`https://…` with non-root path) are fetched as Client ID Metadata Documents with
    strict schema checks (`client_id` match, `redirect_uris`, `token_endpoint_auth_method` absent or `"none"`), no HTTP
    redirects, response size cap, timeout, and SSRF protection blocking private and loopback addresses by default (with
    an explicit loopback opt-in for local test harnesses).
  - `/oauth/authorize` enforces exact `redirect_uri` matching (refusing unknown clients or mismatched `redirect_uri`
    directly with `400` without redirecting), requires PKCE with `code_challenge_method=S256` (refusing missing or
    `plain` PKCE), validates `resource` (RFC 8707), and returns `iss=<issuer>` (RFC 9207) on authorization redirects.
- [ ] **AC4 — NIP-07 kind `22242` consent over a one-time challenge.**
  - `GET /oauth/authorize` renders an HTML consent page showing the client's name, redirect URI host, target resource
    and requested scopes, prompting the user to sign a kind `22242` event (`content: "Tapestry authentication"`,
    `tags: [["challenge", "<one-time challenge>"]]`) with a NIP-07 extension.
  - `POST /oauth/authorize` verifies the event signature, kind (`22242`), content, exact one-time challenge, freshness
    window (±600 s), allowed pubkey membership, and single-use replay protection (both the pending challenge and the
    accepted event id are consumed so replaying a consent signature is refused).
  - Allowed consent pubkeys come from `TAPESTRY_MCP_ALLOWED_PUBKEYS` (hex or `npub`), defaulting when unset to the
    instance's owner pubkey read from `GET /api/tapestry/operations`'s `caller` when `caller.role === "owner"` (failing
    fast at startup when running with an admin key and no `TAPESTRY_MCP_ALLOWED_PUBKEYS`).
- [ ] **AC5 — Audience-bound short-lived access tokens, rotating refresh tokens, and hash-only `0600` store.**
  - `POST /oauth/token` validates `authorization_code` grants (exact `client_id`, `redirect_uri`, `resource`, single-use
    unexpired code, constant-time PKCE `S256` verification) and `refresh_token` grants (rotating the refresh token on
    every use, invalidating the old refresh token, and revoking the grant if a rotated refresh token or used
    authorization code is replayed).
  - Access tokens are short-lived, bound to this server's canonical resource URI, and refused (`401`) if unknown,
    tampered, expired, revoked, issued for another resource, or minted by another server instance.
  - Persistent OAuth state sits behind a store interface with one file-based implementation written whole via temporary
    file and rename, readable only by its user (`0600` inside a `0700` directory), storing only SHA-256 hashes of
    authorization codes, access tokens, refresh tokens and spent consent event ids — never plaintext tokens.
- [ ] **AC6 — No token passthrough and end-to-end verification with `@modelcontextprotocol/client`.**
  - Client Bearer tokens authenticate requests to `/mcp` only and are never forwarded to the Tapestry instance; the
    server signs in to the instance exclusively with its own agent key via `clients/cli`.
  - A contract test suite (`test/mcp-server-http.test.js`) drives the full OAuth + MCP flow over loopback HTTP using
    `@modelcontextprotocol/client` (`Client`, `StreamableHTTPClientTransport`) for both dynamic registration and Client
    ID Metadata Documents, plus all security refusals, token lifecycle checks, store file checks, and upstream request
    auditing.

## Concepts touched

None.

## Out of scope

- Reverse proxies, tunnels, TLS certificates, public domains, container images or deployment manifests.
- Multi-replica / shared external OAuth stores (Redis/Postgres); Story 3 is single-process with a clean store seam.
- Instance-side read-only roles or new graph operations (Stories 4 and 5).
- OAuth token revocation (`RFC 7009`) or introspection (`RFC 7662`) endpoints beyond internal token validation.

## Open questions

- Should remote deployments support multiple human signers in `TAPESTRY_MCP_ALLOWED_PUBKEYS` or strictly one owner key?
  Story 3 accepts one or more pubkeys in `TAPESTRY_MCP_ALLOWED_PUBKEYS` and defaults to the single owner pubkey when
  signed in as owner.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADR: `engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md`
- Test plan: `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md`
- Predecessors: Story 1 (`1-mcp-server-reads.md`), Story 2 (`2-mcp-server-writes.md`)
