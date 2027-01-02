# ADR 0003: Streamable HTTP transport and OAuth 2.1 sign-in with NIP-07 consent

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
HTTP mode is not meant for the public internet until the owner has ruled on every item under "Decisions for the owner" here and in ADR `mcp-server/0006`.
**Date:** 2026-12-19 (updated 2026-12-20; see ADR `mcp-server/0006` for browser pairing and per-caller limits)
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

- **Option 2A — Embedded OAuth 2.1 Authorization Server inside `clients/mcp` with NIP-07 signed consent.**
  The MCP server acts as both the Protected Resource (`/mcp`, RFC 9728 metadata) and its own OAuth 2.1 Authorization
  Server (RFC 8414 metadata, `/oauth/register`, `/oauth/authorize`, `/oauth/token`), verifying human consent with a
  Nostr event signed through NIP-07 over a single-use challenge. Decision 6 settles the event's form.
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
  - *Cons:* Restarting the server drops all client registrations and grants, forcing every client to re-register and
    re-authorize on every restart.

### Decision 6 — Form of the consent signature

The first version signed kind `22242` with content `Tapestry authentication` and one `challenge` tag. A review found that
form bound the signature to nothing but the challenge: not to this server, not to the client, not to the redirect URI.
The words the signer saw named no grant at all. Note that signature binding and the redirect allowlist alone do **not**
stop a server-side relay of a signed approval (a caller that fetches `/oauth/authorize` server-side for a listed redirect
still receives the authorization code in the JSON response); browser pairing (ADR `mcp-server/0006`) is what closes the
relay.

- **Option 6A — NIP-98 HTTP Auth (kind `27235`).** The page posts the authorization request's own fields as a JSON body
  (request id, a fresh single-use challenge, client id, redirect URI, scope, resource, and a per-request token) and sends
  `Authorization: Nostr <base64 event>`. The event's `u` tag is this server's `<issuer>/oauth/authorize`, its `method`
  tag is `POST`, and its `payload` tag is the SHA-256 of that exact body. The content states the grant in words.
  - *Pros:* A published Nostr form whose purpose is binding a signature to one URL, one method and one body; signers and
    libraries already know it. Binding the body binds every field in it, so adding a field to bind later changes no event
    shape. It carries no `challenge` tag, so it never has the shape of a sign-in event for the instance, in either
    direction, and we refuse any approval that carries one.
  - *Cons:* NIP-98 says the content SHOULD be empty; we put the grant in words there, so the signer's own prompt shows
    what is granted. That is a deviation from the NIP's advice, though not from its rules. NIP-98's window is 60 seconds,
    tighter than the instance's sign-in window, which is the intent.
- **Option 6B — Kind `22242` with added tags** (`server`, `client_id`, `redirect_uri`, `challenge`) and the
  grant in the content.
  - *Pros:* Close to the instance's own sign-in event.
  - *Cons:* An ad hoc tag set no other software reads; and being kind `22242` with a `challenge` tag, it shares the shape
    of the instance's sign-in event, which is the confusion this decision removes.

We found no concrete reason NIP-98 is worse, so we chose 6A.

### Decision 7 — Bounds on what an unauthenticated caller can grow

- **Option 7A (superseded by ADR `mcp-server/0006` Decision 4) — A cap or expiry on every table, a body cap on every POST, and one shared token bucket per OAuth route.**
  The initial revision used one shared bucket per route so memory and the store file stayed bounded without trusting
  forwarded headers.
  - *Pros:* Memory and the store file stay bounded whatever arrives.
  - *Cons:* Because the bucket is shared by everyone, one unauthenticated caller sending ~1 request/second can exhaust
    `/oauth/token` or `/oauth/authorize` **indefinitely** — locking out the owner's sign-in, token refresh, and (once
    the access token expires) `/mcp` for as long as the flood continues, not merely for a minute.
- **Option 7B — Per-address limits trusting `X-Forwarded-For` by default.**
  - *Cons:* Trusts a header any caller can forge, unless the tunnel is known and explicitly configured.
- **Option 7C (proposed in ADR `mcp-server/0006`) — Bounded per-caller buckets with isolated owner lanes.**
  Verified live credentials (paired browser cookie on authorize/consent, live refresh token grant, live auth code, live
  pairing link) use an isolated per-credential owner lane; unauthenticated callers use a bounded per-peer bucket map
  with IPv6 `/64` grouping and LRU eviction (socket address by default, or an allowlisted proxy-overwritten
  `TAPESTRY_MCP_CLIENT_IP_HEADER` on a loopback-bound server with a non-loopback `https://` public URL).

## Decision

We chose **Options 1A, 2A, 3A, 4A, 6A and 7C (proposed in ADR `mcp-server/0006`)** (with two-step NIP-07 browser
pairing, per-caller limits and follow-up hardening recorded in detail in ADR `mcp-server/0006`).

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
   - **Writes are refused over HTTP.** With `--http`, any `TAPESTRY_MCP_WRITES` other than `off` stops the server at
     start-up with a message naming the open decision below. Over HTTP every offered tool is a read.
   - **Every remote person shares one admin session.** The server signs in to the instance once, with its own key, and
     every remote client's call runs as that key. The instance cannot tell two remote people apart or hold one to less
     than the key's role. This stays as it is in this story. Proposed ADR mcp-server/0004 (on the stacked docs branch)
     gives remote clients an instance-side read-only role. In the hosted way of Amendment 3 the session is a reader's.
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
   - Every request validates `Host` (DNS rebinding guard). On a public URL only that host is accepted, not the loopback
     names. On a loopback-only server, proxy/tunnel forwarding headers (`CF-Connecting-IP`, `X-Forwarded-For`,
     `Forwarded`, `ngrok-*`) and non-loopback `Origin`/`Referer` headers are refused (`403`) so a Host-rewriting tunnel
     cannot bypass the public-URL redirect allowlist (ADR `mcp-server/0006`). A request to `/mcp` with an `Origin` other
     than this server's own is refused with 403; clients that send no `Origin` (servers, command-line tools) are unaffected.
   - Every `/mcp` request enforces Bearer authentication via
     `requireBearerAuth` + explicit audience verification against `<publicOrigin>/mcp`. Unauthorized requests receive
     `401` with `WWW-Authenticate: Bearer … resource_metadata="<publicOrigin>/.well-known/oauth-protected-resource/mcp"`.
3. **Client registration, Client ID Metadata Documents and the redirect allowlist.**
   - `POST /oauth/register` implements RFC 7591 for public clients (`token_endpoint_auth_method: "none"`). Each
     `redirect_uri` is https, loopback http, or an app scheme, with no fragment, no user info and no unsafe scheme
     (`javascript:`, `data:`, `vbscript:`, `file:`, `blob:`). At most 5 redirect URIs and a 200-character name; the body is
     capped at 16 KiB.
   - `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` lists the exact redirect URIs clients may use. On a public URL that is not
     loopback the server will not start without it; there is no default. A registration or metadata document that
     declares any redirect outside the list is refused, and an authorize request is checked against the list again, so
     taking a URI off the list ends it for clients registered before. One form is not exact:
     `http://127.0.0.1:*/path` (or `localhost`, `[::1]`) admits that loopback path on any port, as RFC 8252 §7.3 asks for
     native apps such as Claude Code. It applies only when listed.
   - URL-formatted `client_id` values (`https://` with non-root path, no traversal segments, no user info, no fragment)
     are fetched once: the host is resolved via c-ares async DNS and every address is checked against IPv4 and canonical
     IPv6 private, loopback and transition/special ranges (loopback only with
     `TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA=1`, for local tests), and the connection is made to the checked
     address, so a second DNS answer cannot swap it. Redirects are not followed, only status 200 is read, the body is
     capped at 16 KiB, a single shared wall-clock deadline of 5 s covers both DNS resolution and HTTPS body reads,
     concurrent fetches are capped and deduplicated (all runtime URL fetches run in the owner concurrency pool because
     authorize requires a paired browser and token checks for a live matching code first), and failures are negatively
     cached (ADR `mcp-server/0006`). `POST /oauth/token` checks the authorization code before resolving `client_id` so
     unauthenticated callers cannot trigger outbound fetches. A failure answers with one generic message and never
     echoes the upstream status or text. The document must name its own URL as `client_id`.
   - Registered clients are capped (`100` by default, `TAPESTRY_MCP_MAX_CLIENTS`). Unused registrations expire after
     `10` minutes and store only a truncated HMAC-SHA-256 tag of the registrant key (grouped by IPv6 `/48` and keyed
     with an ephemeral per-process secret never written to disk, so IP addresses cannot be recovered from the store
     file). Clients awaiting consent (5-minute pending TTL), holding a live authorization code (60 s), or already used
     (`lastUsedAt`) are protected from eviction; at the cap, only unprotected unused entries evict (oldest from the
     heaviest registrant key tag), and a cap full of protected/active clients returns `503`. Active clients expire only
     after 30 days with no live grant and no use. (See ADR `mcp-server/0006` "Open risks" for the pre-authorize
     distributed burst and paired-browser authorize-lure trade-offs.)
4. **Authorization, PKCE, RFC 9207 `iss` and the signed approval.**
   - `GET /oauth/authorize` refuses browser prefetch headers (`400`) and validates `client_id` and the redirect URI
     first. Every refusal at this endpoint is an HTML
     page with status 400 and no redirect: any caller can register a client, so a redirect on error would make the server
     an open redirector (RFC 9700 §4.11.2). The redirect URI only ever receives a code, after a signed approval, or
     `access_denied`, after the person pressed Deny, each with `iss=<issuer>` and `state`.
   - The consent page states exactly what is granted: the graph (the instance's address), read only, and how many tools
     the instance offers, counted from its own list. It shows the client's name marked as given by the client and not
     verified, the client id, the whole redirect URI with its host in the ASCII (punycode) form, and an app-scheme
     redirect as an app on the device rather than as the host it names. It shows the words the signer will sign.
   - The page forbids framing (`X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`), runs its one script by nonce,
     warns the owner to approve only a sign-in they started themselves just now, enables the approve button only after
     `1.5 s` of continuous visible and focused page time, and requires a paired browser cookie
     (`__Host-tapestry_mcp_pair`, `Path=/`, `HttpOnly`, `SameSite=Lax`, `Secure` on `https://`; ADR `mcp-server/0006`)
     plus a per-request CSRF cookie (`__Host-tapestry_mcp_consent_<id16>`, `Path=/`, `HttpOnly`, `SameSite=Strict`,
     `Secure` on `https://`; unprefixed without `Secure` on plain-HTTP loopback). The signed grant text places the
     redirect URI first and sanitizes/truncates `client_name`.
   - `POST /oauth/authorize` accepts JSON only. It needs a valid, unrevoked pairing cookie bound to the pending request,
     this server's own origin in `Origin`, and the per-request token in both the body and the CSRF cookie; otherwise 403,
     with no code in the response, and the request stays open for the real paired page. Past that check the pending
     request is taken, so whatever follows, it is decided once.
   - An approval is checked as Decision 6 sets out: kind `27235`, exactly one `u` equal to `<issuer>/oauth/authorize`,
     one `method` of `POST`, one `payload` equal to the SHA-256 of the posted body, no `challenge` tag, content equal to
     the words the page showed, `created_at` within 60 s, a valid signature (`nostr-tools/pure`, loaded from
     `clients/cli`), body fields equal to the pending request's own (challenge compared in constant time), and a pubkey in
     the allowed set.
   - Pending requests live in memory, expire after 5 minutes (`TAPESTRY_MCP_CHALLENGE_TTL_SEC`) and are capped at 100
     (`TAPESTRY_MCP_MAX_PENDING`). Because each approval is bound to one single-use request, no spent-event table is
     kept.
5. **Grants, tokens, refresh rotation, revocation and no token passthrough.**
   - A grant is one approval. Access tokens are 32-byte random opaque tokens with short TTL (default `3600` s), bound in
     storage to their grant, `resource`, `issuer`, `clientId`, `scope`, `pubkey` and `expiresAt`. Each grant keeps at most
     5 live access tokens; grants are capped at 50 live (`TAPESTRY_MCP_MAX_GRANTS`), and past the cap a new sign-in gets
     503 naming the revoke command.
   - A refresh token comes only with `offline_access` and a client that lists the `refresh_token` grant. It rotates on
     every use; presenting a rotated one, or replaying a used authorization code (including a replay racing grant
     creation), revokes the whole grant. Every grant has an absolute maximum age (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`,
     default 90 days) that refresh rotation cannot extend past. A code is spent by the first exchange that presents it,
     even one that then fails its client or redirect check, as OAuth 2.1 advises; so whoever sees a code can block its
     exchange, though never use it. A refresh may narrow scope, never widen it, and stays with its client and resource.
   - Every token check also checks that the key that approved the grant is still allowed, so removing a key from
     `TAPESTRY_MCP_ALLOWED_PUBKEYS` ends its grants at the next restart.
   - `tapestry-mcp grants list` shows each grant (client, key, scope, created, last used, ends, state).
     `tapestry-mcp grants revoke <id>` writes the id to the store's revocation file (`<store>.revoked.json`); a running
     server applies it before it answers its next token or `/mcp` request, with no restart. The command never writes the
     store file itself, which the running server owns.
   - Client Bearer tokens are never sent to the Tapestry instance; upstream calls always use `createTapestryClient`
     (which signs in with the server's own agent key via `clients/cli`).
6. **The OAuth store interface (`src/oauth/store.js`).**
   - `OAuthStore` is a written interface (JSDoc typedef and `OAUTH_STORE_METHODS`, checked at start-up by
     `assertOAuthStore`). Five methods are atomic single redemptions that any store must make so: `takePending`,
     `takePendingPair`, `consumeAuthCode`, `rotateRefreshToken` and `consumePairingToken`. Every method returns copies,
     and no other module reads a record and writes it back. Revoking a paired browser also revokes every grant and
     unexchanged code it approved.
   - `test/helpers/oauthStoreContract.js` is the contract a second store must pass; `FileOAuthStore` passes it in
     `test/mcp-server-http.test.js` (S1).
   - `FileOAuthStore` keeps only SHA-256 digests of codes and tokens at `<TAPESTRY_HOME>/mcp-oauth.json` (`0600` atomic
     write inside a `0700` directory, made so even when the directory existed). Expired records are dropped on write and
     every table is capped, so the file it rewrites stays bounded.
7. **Limits (`src/oauth/limits.js`).** Each OAuth route (`pair`, `register`, `authorize`, `consent`, `token`) uses
   bounded per-caller buckets with isolated owner lanes for verified live credentials (ADR `mcp-server/0006` Decision 4):
   defaults per minute are `pair=20, register=10, authorize=60, consent=30, token=60` (`TAPESTRY_MCP_RATE_LIMITS`).
   Every POST body is capped: 16 KiB on the OAuth routes, 1 MiB on `/mcp`.

## Decisions for the owner

Each item is open. Until the owner has ruled on all of them, HTTP mode is for loopback and trial use, not the public
internet. The code ships the safe default named in each.

1. **The server is its own authorization server** (Decision 2), with a NIP-07 consent page, rather than delegating to
   an outside identity provider.
2. **Who may consent** (Decision 3). By default only the instance's owner, read from the operations list when the
   server signs in as the owner; signed in as an admin, `TAPESTRY_MCP_ALLOWED_PUBKEYS` is required.
3. **Token lifetimes** (Decision 5): access tokens one hour, refresh tokens 30 days rotated on use, absolute maximum grant
   age 90 days (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`), each overridable.
4. **One process per instance.** The OAuth store is a single-process file; a second replica needs the shared store
   named under Consequences.
5. **Whether remote clients may write.** Default: refused. `--http` with `TAPESTRY_MCP_WRITES` other than `off` will
   not start.
6. **The consent signature's form** (Decision 6): NIP-98 kind `27235`, with the grant in words in the content against
   the NIP's advice that content be empty.
7. **The redirect allowlist.** Default: required on a public URL, exact URIs, no default list. The README gives
   claude.ai's callbacks as the example.
8. **Loopback redirects on any port** (RFC 8252, which Claude Code needs). Default: not admitted; supported only for
   an `http://127.0.0.1:*/path` entry listed in the allowlist.
9. **Limits and caps** (Decision 7 & ADR `mcp-server/0006` Decision 4): bounded per-caller buckets with isolated owner
   lanes, optional `TAPESTRY_MCP_CLIENT_IP_HEADER`, and the default numbers.
10. **Every remote person shares one admin session** (Decision 1). Stays as it is here; proposed ADR mcp-server/0004 on
    the stacked docs branch is where it changes.
11. **Browser pairing** (ADR `mcp-server/0006`): one-time pairing link (`tapestry-mcp pair`) setting a paired-browser
    cookie required for approval, with its default link/browser lifetimes and caps.

## Consequences

- **What this enables:** Remote MCP clients supporting MCP `2026-07-28` or `2025` Streamable HTTP can discover,
  register (or present a Client ID Metadata Document), complete PKCE `S256` + NIP-07 consent, obtain audience-bound
  tokens with rotating refresh tokens, and call the instance's offered tools over `/mcp` without exposing the instance's
  agent key or session cookie.
- **What this constrains:**
  - Single-process deployment only: running two `tapestry-mcp --http` processes against the same `mcp-oauth.json` file
    is unsafe because read-modify-write file replacement does not provide cross-process compare-and-swap for single-use
    authorization codes and rotating refresh tokens.
  - **What a second replica would need:** Replace `FileOAuthStore` behind the `OAuthStore` interface with a shared
    transactional store (such as Redis with Lua/atomic scripts or PostgreSQL with row-level locks / `UPDATE … WHERE
    used = false RETURNING *`) holding registered clients, single-use authorization codes, pending challenges,
    token hashes and grants, passing `test/helpers/oauthStoreContract.js`, plus a shared `ServerEventBus` if
    subscriptions are enabled later.
  - Over HTTP, no writes until the owner rules (item 5); over stdio, `TAPESTRY_MCP_WRITES` is unchanged from Story 2.
  - Every remote client acts as the server's one instance key until instance-side roles (Story 4, ADR 0004) are adopted.
  - Every browser used to approve sign-ins must first be paired via a one-time link, the separate pairing code printed
    beside it (never in the URL), and an owner NIP-07 signature (ADR `mcp-server/0006`). An unauthenticated flood cannot
    lock out existing grants, `/mcp`, refresh, paired approvals, or CIMD sign-ins, and clients awaiting consent or
    holding a live code are protected from eviction mid-sign-in; behind a tunnel without `TAPESTRY_MCP_CLIENT_IP_HEADER`,
    unauthenticated `/oauth/register` callers share the proxy's loopback bucket until a proxy-overwritten IP header is
    configured. A stranger-started sign-in completed in the owner's paired browser has not yet been tested against
    `claude.ai` (see ADR `mcp-server/0006` "Open risks and untested areas").
- **New debt and stopgaps:**
  - **Stopgap — single-process file OAuth store (`clients/mcp/src/oauth/store.js`):** Appropriate for a single-box
    Tapestry deployment; replaced behind `OAuthStore` by a shared transactional backend if multi-replica serving is ever
    needed.
  - **Stopgap — in-memory pending authorization challenges:** Pending consent requests live in process memory (TTL 5
    minutes, capped) rather than on disk; a server restart during an in-flight browser consent requires refreshing the
    authorize URL. Replaced by the shared store's pending table if a second replica is ever needed.

## Amendment 1 (2026-12-22, Proposed — Opt-in phase-1 writes over HTTP)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own.

Updates Decision 1 (writes over HTTP), "Decisions for the owner" item 5, and Consequences: over HTTP, writes remain `off` by default, while `TAPESTRY_MCP_WRITES=phase-1` is now opt-in under Proposed ADR `mcp-server/0007` (separate unchecked consent opt-in, per-grant tool filtering, `tolerate` and `ruling` refusal, write-ahead audit log linking to instance `changeId`, per-grant sliding-window write rate limit, and plain-language screens). `TAPESTRY_MCP_WRITES=phase-2` is refused at startup over HTTP unless `TAPESTRY_MCP_HTTP_PHASE_2=on` (Proposed ADR `mcp-server/0008`).
  - **Stopgap — CLI side files with POSIX locks (`.revoked.json`, `.pair-tokens.json`):** `grants revoke` and `pair`
    write locked sibling files that the running server syncs fail-closed when they change. A shared store replaces them
    with direct transactional writes.
  - **Stopgap — in-memory per-caller rate limiter:** replaced by a shared or edge-proxy limiter if running multiple
    replicas (see ADR `mcp-server/0006`).
- **Firmware reinstall required?** No: no concept definitions change.

## Amendment 2 (2026-12-23, Proposed — Per-write caller role check and shared folder permissions)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own.

1. **Per-write caller role check (`clients/mcp/src/caller-role.js`, `http.js`, `server.js`):** When HTTP writing is enabled, the server checks its Tapestry key's role via `verifyAdminWriteRole` both at startup and fresh before every remote HTTP write with no cache. Only an `admin` key held by protected-concept checks may write; if the key's role changes to `owner`, plain member, `local`, unknown, or cannot be read, the write is refused (`caller-role-not-allowed` or `caller-role-unavailable`) and recorded in the write audit log without reaching the write route, while the server stays running and continues serving reads.
2. **Directory mode preservation (`clients/mcp/src/oauth/fs-private.js`, `oauth/store.js`, `oauth/write-audit.js`):** Updates Decision 6 for `FileOAuthStore` so both `FileOAuthStore` and `FileWriteAuditLog` share one `ensurePrivateDir` helper that sets mode `0700` only on directories it creates itself, leaving pre-existing shared folders' permissions unchanged while keeping store and audit files mode `0600`.

## Amendment 3 (2027-01-01, Proposed — A hosted way of running)

**Status:** Proposed. Merging the pull request that holds this amendment does not accept it; the maintainers accept it in a change of its own.

The connector can run in two ways: for one person on a machine of their own, as this record has it, or beside a hosted brain (ADR `brains-launcher/0005`). One setting says which. The two are never mixed, and a start with settings of both stops with a message that names them. Nothing changes for a self-run connector, except that the path becomes a setting whose default is `/mcp`.

In the hosted way:

1. **The brain approves.** The owner lets an assistant in on the brain itself, with a passkey (ADR `security-auth-exposure/0020`). The connector hands the brain the request, sends the browser on in the same way whether the brain took the request or not, and collects the answer within five minutes of Allow. The signed approval of Decision 6, browser pairing and the owner page (ADRs `mcp-server/0006`, `0009` and `0010`) are off and can't be switched on.
2. **Who an assistant is comes from settings.** Its public name and its return addresses are fixed there. The connector fetches no assistant's public document (Decision 3) and registers none: `/oauth/register` answers 404, and the metadata of Decision 2 doesn't name it. If an assistant changes its return address, the setting changes too, and new connections fail until then.
3. **The path is a setting.** Hosted brains use `/for-assistants`. The resource address, the audience of every token and the metadata addresses of Decision 2 follow it. There is room for a one-time piece after it.
4. **It signs in as a reader.** The one admin session of Decision 1 becomes the reader of ADR `mcp-server/0004`, with a key of the connector's own, and item 10 under "Decisions for the owner" is answered for hosted brains. Each read names its approval, so the brain can tell one approval from another.
5. **It only reads.** `TAPESTRY_MCP_WRITES` other than `off` stops the start.
6. **Reads have limits.** Once an assistant is let in, the limit counts by approval. Before that it counts by the caller's address, which the edge sets. These are first guesses, to be measured on a test brain:

   | Limit | First value |
   |---|---|
   | Questions for each approval | 60 a minute |
   | Questions at once for each brain | 4 |
   | Time for one question | 60 seconds |
   | Size of one answer | 256 KB, and past it a plain sentence that asks for less |
   | Calls with no access, from one address | 30 a minute |

7. **What it keeps.** Its sign-in to the brain is held in memory and never written to disk. Its error log holds no words of a question or an answer. On disk it has hashes of the access it gave out, as Decision 5 has it, the assistant's name and times, and each approval's name.
8. **Ending.** Access ends at the brain, which checks at every read (ADR `security-auth-exposure/0020` Decision 7). When the brain answers that an approval no longer stands, the connector ends its own grant for it.

**Stopgap:** the limits above are guesses. Measured numbers replace them after the test brain.

## Implementation notes

- **Dependency added (`clients/mcp/package.json`):** `"@modelcontextprotocol/node": "2.1.3"` (exact pin, lockfile updated).
- **New modules (`clients/mcp/src/`):**
  - `src/oauth/crypto.js` — random token generation, `sha256Hex`, `sha256Base64Url`, constant-time equality, PKCE `S256`
    verifier.
  - `src/oauth/store.js` — `OAuthStore` interface, `assertOAuthStore`, and the atomic-rename `0600` hash-only
    `FileOAuthStore` with caps, expiry and the revocation file.
  - `src/oauth/redirects.js` — redirect URI shape, the allowlist parser and matcher (pure).
  - `src/oauth/limits.js` — the per-route token buckets and the body caps.
  - `src/grants.js` — `tapestry-mcp grants list | revoke <id>`.
  - `src/oauth/metadata.js` — RFC 9728 Protected Resource Metadata and RFC 8414 Authorization Server Metadata builders and
    endpoint handlers.
  - `src/oauth/clients.js` — RFC 7591 dynamic registration, the Client ID Metadata Document fetch pinned to the checked
    address, and redirect checks against the allowlist.
  - `src/oauth/consent.js` — the consent page, its NIP-07 signing script, and NIP-98 approval verification.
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
