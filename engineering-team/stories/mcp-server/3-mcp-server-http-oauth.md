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
Specification (revision `2026-07-28`). A human authorizes a client once through a browser consent page by signing,
with a NIP-07 extension, a NIP-98 approval bound to this server, that one request, the client and its redirect URI; the
server verifies the signature against its allowed pubkeys, issues audience-bound short-lived access tokens and rotating refresh tokens, and signs in to the Tapestry
instance solely with its own agent key through `clients/cli` — never passing a client's OAuth token to the instance.

This story delivers code and loopback tests only: no reverse proxy, tunnel, DNS domain, TLS termination or production
deployment manifest is included. HTTP mode is not meant for the public internet until the owner rules on the open
decisions in ADRs 0003 and 0006; until then writes over HTTP are refused, browsers must be paired via one-time link,
and a public URL needs an exact redirect allowlist.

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
    transport-agnostic factory (`src/server.js`), pure mapping (`src/mapping.js`) and generated instructions
    (`src/instructions.js`) from Stories 1 and 2. Over HTTP, `TAPESTRY_MCP_WRITES` other than `off` stops the server at
    start-up, naming the open owner decision.
  - A request to `/mcp` with an `Origin` other than the server's own is refused with `403`. Every POST body is capped.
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
    `redirect_uris` (at most 5, no user info) and returns an opaque `client_id`. Registrations are capped, and unused
    ones expire.
  - `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` lists the exact redirect URIs clients may use; on a non-loopback public URL the
    server will not start without it. Registrations and metadata documents with a redirect outside it are refused.
    Loopback redirects on any port are admitted only for a listed `http://127.0.0.1:*/path` entry.
  - URL-formatted `client_id` values (`https://…` with non-root path) are fetched as Client ID Metadata Documents with
    strict schema checks (`client_id` match, `redirect_uris`, `token_endpoint_auth_method` absent or `"none"`), no HTTP
    redirects, response size cap, timeout, and SSRF protection blocking private and loopback addresses by default (with
    an explicit loopback opt-in for local test harnesses). The connection goes to the address that was checked, and a
    failure never echoes upstream text.
  - `/oauth/authorize` enforces exact `redirect_uri` matching (refusing unknown clients or mismatched `redirect_uri`
    directly with `400` without redirecting), requires PKCE with `code_challenge_method=S256` (refusing missing or
    `plain` PKCE), validates `resource` (RFC 8707), and returns `iss=<issuer>` (RFC 9207) on authorization redirects.
    Every refusal at this endpoint is a page, never a redirect.
- [ ] **AC4 — A signed approval bound to this server, this request, the client and the redirect URI.**
  - `GET /oauth/authorize` and `POST /oauth/authorize` require a paired browser cookie obtained from a one-time link
    and separate pairing code printed beside it (never in the URL) issued by `tapestry-mcp pair` (behind the
    `PairingLinkIssuer` seam; ADR 0006) whose confirmation page requires typing the pairing code into the signed body
    and an allowed owner's NIP-07 signature on `POST /oauth/pair` (`GET` never pairs and never spends the link; pending
    challenges are capped per link with fair per-peer eviction; wrong codes fail without spending the link under a
    per-caller attempt limit that a link holder without the owner key cannot advance); `GET /oauth/authorize` refuses
    prefetch requests (`400`); unpaired browsers receive `403` with instructions naming what to run and where, and never
    receive an authorization code. Paired browsers can be listed and revoked (`tapestry-mcp pair list`,
    `tapestry-mcp pair revoke <id>`), and revoking a browser also revokes every grant and unexchanged code it approved.
  - `GET /oauth/authorize` renders an HTML consent page that states the graph, read only, and the tool count; marks the
    client's name as not verified; shows the whole redirect URI (host in punycode, an app scheme shown as an app); warns
    to approve only a sign-in started yourself just now and delays enabling the approve button for `1.5 s` of continuous
    visible/focused time; and shows the words to be signed (redirect URI first, client name sanitized and capped at 60
    characters). It forbids framing.
  - The page signs a NIP-98 event (kind `27235`; `u` the authorize URL, `method` `POST`, `payload` the SHA-256 of the
    posted body, which holds the request id, a fresh single-use challenge, client id, redirect URI, scope and resource),
    with the grant in words as content.
  - `POST /oauth/authorize` accepts only same-origin JSON (`Origin`, paired-browser cookie matching the pending request,
    and per-request CSRF token in body and cookie — `__Host-` + `Path=/` + `Secure` on `https://`), takes the pending
    request once, and checks kind, each tag, the body hash, the words, a 60 s window, the signature, the body's fields
    against the request, and allowed pubkey membership. An approval carries no `challenge` tag.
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
  - Persistent OAuth state sits behind a written store interface with atomic single redemption of codes and refresh
    tokens, and a contract test any second store must pass. The one file-based implementation is written whole via
    temporary file and rename, readable only by its user (`0600` inside a `0700` directory), stores only SHA-256 hashes
    of authorization codes, access tokens and refresh tokens, and stays bounded by caps and expiry.
  - Pending requests, registrations, grants, paired browsers and every OAuth route are bounded (caps, expiry, absolute
    maximum grant age of 90 days default, and per-caller rate limits with isolated owner lanes that do not trust
    forwarded headers by default).
  - `tapestry-mcp grants list` and `tapestry-mcp grants revoke <id>` list and revoke grants; `tapestry-mcp pair`,
    `pair list` and `pair revoke <id>` manage paired browsers; a running server honours changes without a restart.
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
- OAuth token revocation (`RFC 7009`) or introspection (`RFC 7662`) endpoints; revocation is the owner's
  `tapestry-mcp grants revoke` command.
- Giving each remote person their own instance identity: every remote client acts as the server's one key (ADR 0004
  proposes the instance-side read-only role).

## Open questions

- Should remote deployments support multiple human signers in `TAPESTRY_MCP_ALLOWED_PUBKEYS` or strictly one owner key?
  Story 3 accepts one or more pubkeys in `TAPESTRY_MCP_ALLOWED_PUBKEYS` and defaults to the single owner pubkey when
  signed in as owner.

## Linked artifacts

- Epic: `engineering-team/epics/mcp-server.md`
- ADRs: `engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md`, `engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md`
- Test plan: `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md`
- Predecessors: Story 1 (`1-mcp-server-reads.md`), Story 2 (`2-mcp-server-writes.md`)
