# ADR 0006: Browser pairing, per-caller limits and HTTP OAuth hardening

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
HTTP mode is not meant for the public internet until the owner has ruled on every item under "Decisions for the owner" in this record and in ADR `mcp-server/0003`.
**Date:** 2026-12-20
**Story:** `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md`

*(Numbered `0006` because `0004-instance-read-only-role.md` and `0005-instance-context-read-operation.md` are reserved by the stacked instance-requests proposal.)*

## Context

ADR `mcp-server/0003` added Streamable HTTP at `/mcp` with an embedded OAuth 2.1 Authorization Server, NIP-98 (kind `27235`) signed consent, an exact redirect allowlist (`TAPESTRY_MCP_ALLOWED_REDIRECT_URIS`), and bounded storage.

An independent security check of that design exposed two architectural gaps and several defense-in-depth flaws:

1. **The consent signature alone does not stop a server-side relay.** NIP-98 binds the signature to this server's `/oauth/authorize` URL, `POST`, and the exact request body, and `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` prevents registering an attacker's host as a redirect URI. However, because `POST /oauth/authorize` returns the authorization `code` inside its JSON `redirect_to` body to whichever HTTP caller posted the signature, a stranger can register a client with a listed redirect URI (or use a listed public client), fetch `GET /oauth/authorize` server-side to get the CSRF cookie and challenge, induce the owner to sign the identical grant words on another page, POST that signature with a forged `Origin` header and the cookie they received, extract the `code` from `redirect_to`, exchange it with their own PKCE verifier, and call `/mcp`.
2. **A single shared rate-limit bucket per route enables sustained owner lockout.** Because one token bucket per route was shared by all callers, an unauthenticated caller sending ~1 request/second to `/oauth/token` or `/oauth/authorize` could exhaust the bucket indefinitely — blocking the owner's sign-in and token refresh (and therefore `/mcp` once the 1-hour access token expired), not merely "up to a minute".
3. **Additional hardening gaps:**
   - Client ID Metadata Document (CIMD) fetches relied on Node's socket idle timeout with no overall wall-clock deadline, concurrency cap, or negative cache, and IPv6 SSRF checks missed transition/special ranges (`::/96`, NAT64 `64:ff9b::/96`, 6to4 `2002::/16`, `fec0::/10`, Teredo, documentation, discard).
   - A tunnel configured to rewrite `Host` to loopback reached a loopback-only server that requires no redirect allowlist.
   - `client_name` entered the signed consent words unfiltered and ahead of the redirect URI.
   - A malformed revocation side file caused one `500` and was then silently skipped on later requests because its stat stamp was recorded before parsing.
   - An authorization-code replay racing between `consumeAuthCode` and `setAuthCodeGrant` could miss revoking the newly created grant.
   - Concurrent CLI revocations could overwrite each other without a file lock.
   - Refresh rotation extended `expiresAt` indefinitely with no absolute maximum grant age.
   - Cookies lacked the `__Host-` prefix on `https://`.

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Decision 1 — Binding approvals to the owner's browser

- **Option 1A — One-time pairing link printed on the server host (`tapestry-mcp pair`) setting a long-lived paired-browser cookie.**
  The owner runs `tapestry-mcp pair` on the machine running the server (or later obtains the link from a hosted brain's admin page). Opening the one-time link sets a long-lived `HttpOnly` cookie whose value is stored only as a SHA-256 hash. Both `GET /oauth/authorize` and `POST /oauth/authorize` require a valid, unrevoked pairing cookie in addition to the per-request CSRF token, `Origin`, and NIP-98 signature, and each pending request is bound to the paired browser id that opened it. Unpaired browsers see a plain `403` page explaining what to run and where. Paired browsers can be listed and revoked (`tapestry-mcp pair list`, `tapestry-mcp pair revoke <id>`).
  - *Pros:* One-time setup per browser; zero friction on every subsequent OAuth sign-in; a stranger on the internet has no path to obtain the `HttpOnly` cookie or mint a link; checking the cookie on `GET /oauth/authorize` also stops unpaired callers from allocating pending consent slots or triggering outbound CIMD fetches; revoking a browser ends even an in-flight consent page immediately.
  - *Cons:* Requires pairing each browser once (and re-pairing if cookies are cleared or the browser pairing expires/is revoked).
- **Option 1B — Require typing a fresh one-time terminal code on every consent page.**
  - *Pros:* No long-lived cookie.
  - *Cons:* Requires shell access to the server host on every single OAuth approval (poor fit for mobile and daily reconnects) and still needs an out-of-band link/UI path on a hosted brain.
- **Option 1C — Mutual TLS (mTLS) client certificates.**
  - *Pros:* Strong cryptographic channel binding.
  - *Cons:* Does not survive typical reverse proxies/tunnels without custom TLS termination and has poor browser/mobile UX.

We chose **Option 1A**.

### Decision 2 — Link-issuance interface (`PairingLinkIssuer`)

- **Option 2A — Separate `PairingLinkIssuer` interface (`issuePairingLink`, `listPairedBrowsers`, `revokePairedBrowser`) from `createPairingService` (redemption and approval check).**
  The CLI uses `createFilePairingIssuer`, which writes only SHA-256 hashes to locked sibling files (`<store>.pair-tokens.json`, `<store>.revoked.json`). A hosted brain's admin page can later call `createStorePairingIssuer` (backed directly by `OAuthStore`) without changing a single line of `createPairingService`, `consent.js`, or `router.js`.
  - *Pros:* Clean replacement seam; keeps CLI decoupled from the running server's store ownership.
  - *Cons:* One extra small interface to keep in sync with `OAuthStore`.
- **Option 2B — Hardcode CLI file writes directly inside the pairing service.**
  - *Cons:* Forces rewriting the approval path when a hosted admin page issues pairing links.

We chose **Option 2A**.

### Decision 3 — Pairing and CSRF cookie attributes (two browser traps)

1. **`SameSite` across cross-site redirects (Trap 1):**
   A remote MCP client (such as a web assistant) redirects the owner's browser to `GET /oauth/authorize?...` via a cross-site top-level navigation.
   - `SameSite=Strict` on the pairing cookie would be withheld by browsers on that cross-site top-level `GET`, causing paired browsers to be rejected as unpaired on arrival.
   - **`SameSite=Lax`** on the pairing cookie is sent on safe top-level navigations (`GET` redirects) and withheld on cross-site `POST`, `fetch`/`XHR`, subresources, and iframes. Because `GET /oauth/authorize` performs no approval and forbids framing (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), and `POST /oauth/authorize` still requires `Origin === issuer`, the `SameSite=Strict` per-request CSRF double-submit cookie, matching `entry.pairingId`, and a NIP-98 signature, `SameSite=Lax` closes the redirect trap without weakening CSRF protection.
2. **`__Host-` and `Secure` on plain-HTTP loopback (Trap 2):**
   RFC 6265bis requires `__Host-` cookies to set `Secure`, `Path=/`, and no `Domain`. Browsers diverge on plain `http://127.0.0.1` and `http://localhost`: Chromium stores `Secure` cookies on loopback, Firefox treats `localhost` as trustworthy with inconsistencies on `127.0.0.1`, and Safari/WebKit refuses to store or send `Secure` cookies over plain `http://` even on loopback.
   - **Scheme-aware cookie naming:** Because `http-config.js` permits `http://` **only** on loopback and requires `https://` for every non-loopback bind or public URL:
     - On **`https://`** issuers: both cookies carry `__Host-`, `Path=/`, `HttpOnly`, `Secure`, and no `Domain` (`__Host-tapestry_mcp_pair` with `SameSite=Lax`; `__Host-tapestry_mcp_consent_<id16>` with `SameSite=Strict`), and the server reads **only** those `__Host-` names (preventing sibling-host cookie tossing).
     - On plain **`http://` loopback** issuers: both cookies omit `__Host-` and `Secure` (`tapestry_mcp_pair` with `Path=/; HttpOnly; SameSite=Lax`; `tapestry_mcp_consent_<id16>` with `Path=/oauth/authorize; HttpOnly; SameSite=Strict`), and the server reads **only** the unprefixed names, guaranteeing consistent behavior across Safari, Firefox, Chrome, and local test clients without relaxing HTTPS deployments.
3. **One-time link format:** `<issuer>/oauth/pair?token=<secret>` redeems on `GET` in one step (refusing non-`GET` with `405` and ignoring `Sec-Purpose`/`Purpose` prefetch headers without consuming the token), sends `Cache-Control: no-store` and `Referrer-Policy: no-referrer`, and strips `?token=` from browser history with a nonce'd `history.replaceState` script. Because the token is short-lived (default 5 min) and single-use, any post-redemption log entry is already spent.

### Decision 4 — Per-caller rate limits with isolated owner lanes (N2)

- **Option 4A — Separate bounded `owner` and `caller` token-bucket maps per route.**
  - `owner` lane (capped at 256 entries per route): keyed by verified live owner credentials — `paired:<browserId>` on `authorize`, `consent`, and `register`; `grant:<grantId>` for live refresh tokens on `token`; `authcode:<clientId>` for live unused authorization codes on `token`; `pair:<tokenId>` for live unused pairing links on `pair`. Authenticated `/mcp` calls bypass OAuth rate limits.
  - `caller` lane (capped at 1024 entries per route, with refilled-bucket pruning and a shared overflow bucket so memory stays O(1)): keyed by socket `remoteAddress` by default (`X-Forwarded-For`, `X-Real-IP`, `Forwarded`, and `CF-Connecting-IP` are ignored). Operators behind a trusted reverse proxy or tunnel on an `https://` public URL may explicitly opt in via `TAPESTRY_MCP_CLIENT_IP_HEADER=<header-name>` (refused on loopback-only servers) to isolate unauthenticated `/oauth/register` callers by external IP.
  - *Pros:* Even when all traffic arrives over one loopback tunnel socket (`127.0.0.1`), a stranger flooding any OAuth route can never starve the owner's `/mcp` calls, token refresh, pairing link redemption, or paired-browser sign-in, and cannot evict owner buckets or grow memory unboundedly.
  - *Cons:* Slightly more code than one global bucket; unauthenticated dynamic registration behind a tunnel still shares one socket peer unless `TAPESTRY_MCP_CLIENT_IP_HEADER` is configured (CIMD clients bypass `/oauth/register` altogether).
- **Option 4B — Trust `X-Forwarded-For` by default.**
  - *Cons:* Trivially bypassed by any caller sending arbitrary `X-Forwarded-For` values.

We chose **Option 4A**.

### Decision 5 — Hardening (N3–N9 and maximum grant age)

- **CIMD fetch deadline, concurrency cap, negative cache, and IPv6 SSRF (`src/oauth/clients.js`, N3 & M3):** Enforce a single overall wall-clock `setTimeout` (`timeoutMs`, default 5 s) that destroys both `req` and `res`; coalesce identical in-flight CIMD URLs and cap concurrent outbound fetches (`8`); negatively cache fetch/validation failures (`30 s`, bounded to `128` entries); parse IPv6 canonically into 8×16-bit words and block `::/96` (including `::`, `::1`, and deprecated IPv4-compatible `::7f00:1`), IPv4-mapped private ranges (`::ffff:0:0/96`), IPv4-translated (`::ffff:0:0:0/96`), NAT64 (`64:ff9b::/96`, `64:ff9b:1::/48`), discard (`100::/64`), Teredo (`2001::/32`), documentation (`2001:db8::/32`), 6to4 (`2002::/16`), ULA (`fc00::/7`), link-local (`fe80::/10`), site-local (`fec0::/10`), and multicast (`ff00::/8`).
- **Loopback Host-rewriting tunnel guard (`src/http.js`, N4):** On a loopback-only server (`publicIsLoopback`), refuse (`403 access_denied`) any request carrying proxy/tunnel headers (`CF-Connecting-IP`, `CF-Ray`, `CF-Visitor`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`, `X-Real-IP`, `Forwarded`, `ngrok-*`) or a non-loopback `Origin` or `Referer`.
- **Sanitized, redirect-first consent text (`src/oauth/consent.js`, N5):** Strip control characters, Unicode bidi/zero-width characters, and double quotes from `client_name`, cap at 60 characters, and place `Send access to <redirectUri>.` at the very start of the signed grant sentence.
- **Fail-closed side-file sync & CLI locks (`src/oauth/store.js`, N6 & N9):** Parse and validate `.revoked.json` and `.pair-tokens.json` before recording their stat stamps so malformed files fail closed on every request until repaired; serialize CLI side-file updates with an exclusive `0600` POSIX lockfile (`withFileLock`).
- **Race-free auth-code replay revocation (`src/oauth/store.js`, `src/oauth/tokens.js`, N7):** `consumeAuthCode` records `replayDetected: true` on any reuse even before `grantId` is attached; `setAuthCodeGrant` checks `replayDetected` and immediately revokes the grant, causing `exchangeAuthorizationCode` to return `400 invalid_grant` without issuing tokens.
- **Absolute maximum grant age (`src/http-config.js`, `src/oauth/tokens.js`, `src/oauth/store.js`, `src/grants.js`, M1):** Record immutable `maxExpiresAt` on every grant (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`, default 90 days), cap all access and refresh expiries to it, refuse refreshes and `/mcp` tokens once reached, and display `max_expires_at` in `grants list --json`.

## Decision

We chose **Options 1A, 2A, 3 (scheme-aware `__Host-` + `SameSite=Lax`/`Strict`), 4A, and 5**.

## Decisions for the owner

Alongside the open items in ADR `mcp-server/0003`:

1. **Pairing lifetimes and caps:** One-time link TTL `300` s (`TAPESTRY_MCP_PAIR_LINK_TTL_SEC`), paired browser cookie TTL 30 days (`TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC`), max paired browsers `20` (`TAPESTRY_MCP_MAX_PAIRED_BROWSERS`).
2. **Maximum grant age:** 90 days default (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`), immutable across refresh rotations.
3. **Opt-in proxy IP header:** `TAPESTRY_MCP_CLIENT_IP_HEADER` stays unset by default and is accepted only with an `https://` non-loopback `TAPESTRY_MCP_PUBLIC_URL`.

## Consequences

- **What this enables:** A stranger who induces the owner to sign grant text on another page can no longer obtain an authorization code or tokens; an unauthenticated flood can no longer lock the owner out of `/mcp`, refresh, pairing, or sign-in; CIMD fetches cannot exhaust sockets via trickle responses or reach IPv6 transition/private ranges; Host-rewriting tunnels cannot reach an unprotected loopback server; grants have a bounded total lifetime.
- **What this constrains:** Every browser used to approve OAuth sign-ins must first open a one-time pairing link generated on the server host (or later from a hosted admin page).
- **New debt and stopgaps (each named with its replacement):**
  - **Stopgap — CLI-only `FilePairingIssuer` (`clients/mcp/src/pair.js`):** Appropriate for self-hosted boxes; replaced or supplemented behind `PairingLinkIssuer` by a hosted brain's admin page calling `createStorePairingIssuer` without changing the approval check.
  - **Stopgap — Locked side-file IPC (`<store>.pair-tokens.json`, `<store>.revoked.json` + `.lock`):** Needed only while `FileOAuthStore` is single-process; replaced by direct transactional writes when `FileOAuthStore` is swapped behind `OAuthStore` for a shared database.
  - **Stopgap — In-memory per-caller rate limiter and CIMD caches:** Per-process only; replaced behind the `limits.js` / `clients.js` seams by shared storage or edge-proxy limits in multi-replica deployments.
- **Firmware reinstall required?** No: no concept definitions change.

## Implementation notes

- `clients/mcp/src/oauth/pairing.js` (new) — `PairingLinkIssuer` (`PAIRING_ISSUER_METHODS`, `assertPairingIssuer`), `createFilePairingIssuer`, `createStorePairingIssuer`, `createPairingService`, cookie helpers, prefetch guard, pairing/unpaired HTML pages.
- `clients/mcp/src/pair.js` (new) — `runPairCommand` for `tapestry-mcp pair [list | revoke <id>]`.
- `clients/mcp/bin/tapestry-mcp.js` — dispatches `pair` subcommand.
- `clients/mcp/src/http-config.js` — `TAPESTRY_MCP_PAIR_LINK_TTL_SEC`, `TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC`, `TAPESTRY_MCP_MAX_GRANT_AGE_SEC`, `TAPESTRY_MCP_MAX_PAIRED_BROWSERS`, `TAPESTRY_MCP_CLIENT_IP_HEADER`.
- `clients/mcp/src/oauth/store.js` — `STORE_VERSION = 3` (clean upgrade from v2), pairing methods, live credential peeks, `withFileLock`, `.pair-tokens.json` & `.revoked.json` fail-closed sync, `replayDetected` in `consumeAuthCode`/`setAuthCodeGrant`.
- `clients/mcp/src/oauth/limits.js` — per-caller + owner-lane bounded buckets, `extractPeerKey`, `pair` route.
- `clients/mcp/src/oauth/clients.js` — overall deadline in `fetchPinned`, concurrency cap, in-flight dedup, negative cache, canonical IPv6 SSRF checks.
- `clients/mcp/src/oauth/consent.js` — `sanitizeClientNameForConsent`, redirect-first `describeGrant`, scheme-aware `__Host-` CSRF cookie, `pairingId` binding.
- `clients/mcp/src/oauth/tokens.js` — `maxGrantAgeSec` ceiling, race-free `setAuthCodeGrant` replay check, live credential peek helpers.
- `clients/mcp/src/oauth/router.js` — `GET /oauth/pair`, pairing enforcement on `GET`/`POST /oauth/authorize`, owner vs caller rate-limit lanes.
- `clients/mcp/src/http.js` — `AsyncLocalStorage` socket peer tracking, `loopbackTunnelGuard`, `store.setIssuer(publicOrigin)`, wires `createPairingService`.
- `clients/mcp/src/grants.js` — exposes `max_expires_at` and checks `maxExpiresAt` in `stateOf`.
- `test/helpers/oauthStoreContract.js` & `test/mcp-server-http.test.js` — store contract extensions and groups `P1`–`P5`, `N2a`–`N2b`, `N3`–`N9`, `M1`, `V1`.

## Out of scope

- A hosted brain's admin UI page for displaying pairing links (only the `PairingLinkIssuer` seam is defined here).
- Multi-replica shared OAuth/rate-limit stores (only the `OAuthStore` and limiter seams are maintained here).
- Remote write operations over HTTP (still refused at startup) and instance-side read-only roles (ADR `mcp-server/0004`).
