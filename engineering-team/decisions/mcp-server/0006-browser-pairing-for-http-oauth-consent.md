# ADR 0006: Browser pairing, per-caller limits and HTTP OAuth hardening

**Status:** Proposed. Merging the pull request that holds this record does not accept it; the maintainers accept it in a change of its own.
HTTP mode is not meant for the public internet until the owner has ruled on every item under "Decisions for the owner" in this record and in ADR `mcp-server/0003`, and until the open items under "Open risks and untested areas" below are checked.
**Date:** 2026-12-20
**Story:** `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md`

*(Numbered `0006` because `0004-instance-read-only-role.md` and `0005-instance-context-read-operation.md` are reserved by the stacked instance-requests proposal.)*

## Context

ADR `mcp-server/0003` added Streamable HTTP at `/mcp` with an embedded OAuth 2.1 Authorization Server, NIP-98 (kind `27235`) signed consent, an exact redirect allowlist (`TAPESTRY_MCP_ALLOWED_REDIRECT_URIS`), and bounded storage.

Security and code reviews of that design and of the initial pairing branch exposed these gaps:

1. **The consent signature alone does not stop a server-side relay.** NIP-98 binds the signature to this server's `/oauth/authorize` URL, `POST`, and the exact request body, and `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` prevents registering an attacker's host as a redirect URI. However, because `POST /oauth/authorize` returns the authorization `code` inside its JSON `redirect_to` body to whichever HTTP caller posted the signature, a stranger could register a client with a listed redirect URI, fetch `GET /oauth/authorize` server-side, induce the owner to sign the identical grant words on another page, POST that signature with a forged `Origin` header, extract the `code`, and call `/mcp`.
2. **A GET-redeemed pairing link can be spent by link scanners, unfurlers, or any third party who sees it first.** If `GET /oauth/pair?token=…` immediately pairs the requester without an owner signature, a chat unfurler, mail scanner, or leaked link reopens the server-side relay for the browser cookie's lifetime.
3. **Shared rate-limit buckets, unauthenticated CIMD fetches, the client cap, and the overflow bucket allowed lock-outs.**
   - A single shared bucket per route let one caller block refresh, pairing, and sign-in indefinitely.
   - `POST /oauth/token` resolved `client_id` before checking the authorization code, letting any unauthenticated caller trigger outbound CIMD fetches and hold all 8 concurrency slots (and DNS lookups sat outside the 5 s fetch deadline).
   - One hundred unused dynamic registrations (with a 1-hour TTL) could fill `maxClients` and return `503` to honest clients.
   - Full IPv6 addresses were not grouped, a shared `__overflow__` bucket could be poisoned once 1,024 caller keys existed, and `TAPESTRY_MCP_CLIENT_IP_HEADER` needed to refuse client-appended headers (`X-Forwarded-For`, `Forwarded`) and non-loopback binds.
4. **Additional hardening gaps:**
   - A tunnel configured to rewrite `Host` to loopback could reach a loopback-only server that requires no redirect allowlist.
   - `client_name` entered the signed consent words unfiltered and ahead of the redirect URI; the consent page gave no warning against approving a sign-in you did not start yourself and no short delay before enabling the approve button.
   - Malformed revocation/pairing side files needed to fail closed on every request; damaged main store files (`[]`, `null`, unknown version) needed to refuse startup rather than silently resetting; missing `expiresAt` needed to be treated as expired; concurrent CLI writes needed safe lockfile takeover; revoking a browser needed to end the grants it approved; pairing link `--ttl` needed an upper bound; a full pairing inbox needed to refuse rather than silently dropping earlier links.
   - Auth-code replay racing grant creation needed to revoke the grant; refresh rotation needed an absolute maximum grant age; cookies needed `__Host-` on `https://`.

**Orientation.** No concept definitions change; the Concept Graph API was not consulted.

## Options considered

### Decision 1 — Binding approvals to the owner's browser via two-step NIP-07 pairing

- **Option 1A — One-time pairing link (`tapestry-mcp pair`) opening a challenge page whose "Pair this browser" button requires the owner's NIP-07 signature on `POST /oauth/pair`.**
  The owner runs `tapestry-mcp pair` on the machine running the server (or later obtains the link from a hosted brain's admin page). `GET /oauth/pair?token=<secret>` never pairs, never spends the link, never echoes the raw secret, and sets only a short-lived per-request pairing CSRF cookie. It renders a confirmation page with a **"Pair this browser"** button and scrubs `?token=` from browser history with `history.replaceState`. Pressing the button signs a one-time NIP-98 (`kind: 27235`) challenge bound to `u = <issuer>/oauth/pair`, `method = POST`, and `payload = sha256(body)` using the owner's NIP-07 extension and sends `POST /oauth/pair`. Only after verifying `Origin`, pairing CSRF cookie + body, and an allowed owner key's signature does the server atomically consume the one-time link and set the long-lived `HttpOnly` paired-browser cookie (stored as a SHA-256 hash alongside `pubkey` and `user_agent`). Both `GET` and `POST /oauth/authorize` require a valid, unrevoked pairing cookie, and each pending request is bound to the paired browser id that opened it. Unpaired browsers see a `403` page explaining what to run and where. Paired browsers can be listed (`tapestry-mcp pair list`) and revoked (`tapestry-mcp pair revoke <id>`), and revoking a browser immediately revokes every grant (access and refresh tokens), unexchanged authorization code, and pending consent request that browser approved.
  - *Pros:* One-time setup per browser; link scanners, chat unfurlers, `X-Moz: prefetch`, and third parties who see a link without the owner's Nostr key cannot pair or burn the link; a stranger on the internet has no path to obtain the `HttpOnly` cookie; checking the cookie on `GET /oauth/authorize` stops unpaired callers from allocating pending consent slots or triggering outbound CIMD fetches; revoking a browser ends its grants and in-flight consent pages at once.
  - *Cons:* Requires pairing each browser once with the owner's NIP-07 extension (and re-pairing if cookies are cleared or the pairing expires/is revoked).
- **Option 1B — Redeem the pairing link on `GET` without a signature.**
  - *Cons:* Any link previewer, mail scanner, or person who opens a leaked link first obtains a 30-day paired cookie and reopens the server-side relay.
- **Option 1C — Mutual TLS (mTLS) client certificates.**
  - *Cons:* Does not survive typical reverse proxies/tunnels without custom TLS termination and has poor browser/mobile UX.

We chose **Option 1A**.

### Decision 2 — Link-issuance interface (`PairingLinkIssuer`)

- **Option 2A — Separate `PairingLinkIssuer` interface (`issuePairingLink`, `listPairedBrowsers`, `revokePairedBrowser`) from `createPairingService`.**
  The CLI uses `createFilePairingIssuer`, which writes only SHA-256 hashes to locked sibling files (`<store>.pair-tokens.json`, `<store>.revoked.json`). A hosted brain's admin page can later call `createStorePairingIssuer` (backed directly by `OAuthStore`) without changing `createPairingService`, `consent.js`, or `router.js`. Both implementations enforce a maximum link lifetime of `3600` seconds (1 hour), and the file inbox refuses new links once it holds `20` unredeemed entries rather than silently dropping earlier printed links.
- **Option 2B — Hardcode CLI file writes inside the pairing service.**
  - *Cons:* Forces rewriting the approval path when a hosted admin page issues pairing links.

We chose **Option 2A**.

### Decision 3 — Pairing and CSRF cookie attributes (two browser traps and loopback port sharing)

1. **`SameSite` across cross-site redirects (Trap 1):**
   A remote MCP client redirects the owner's browser to `GET /oauth/authorize?...` via a cross-site top-level navigation.
   - `SameSite=Strict` on the pairing cookie would be withheld on that top-level `GET`, rejecting paired browsers on arrival.
   - **`SameSite=Lax`** on the pairing cookie is sent on safe top-level navigations (`GET` redirects) and withheld on cross-site `POST`, `fetch`/`XHR`, subresources, and iframes. Because `GET /oauth/authorize` performs no approval and forbids framing (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), and `POST /oauth/authorize` requires `Origin === issuer`, the `SameSite=Strict` per-request CSRF cookie + body, matching `entry.pairingId`, and a NIP-98 signature, `SameSite=Lax` supports cross-site arrivals without weakening CSRF checks. (See "Open risks" below for the remaining stranger-started sign-in delivery channel.)
2. **`__Host-`, `Secure`, and loopback port sharing (Trap 2):**
   RFC 6265bis requires `__Host-` cookies to set `Secure`, `Path=/`, and no `Domain`. On plain `http://127.0.0.1` and `http://localhost`, browsers diverge on `Secure` cookies (Safari/WebKit refuses to store or send `Secure` cookies over plain `http://` even on loopback).
   - **Scheme-aware cookie naming:** Because `http-config.js` permits `http://` **only** on loopback and requires `https://` for every non-loopback bind or public URL:
     - On **`https://`** issuers: the pairing cookie (`__Host-tapestry_mcp_pair`, `SameSite=Lax`), pairing CSRF cookie (`__Host-tapestry_mcp_pair_csrf_<id16>`, `SameSite=Strict`), and consent CSRF cookie (`__Host-tapestry_mcp_consent_<id16>`, `SameSite=Strict`) all carry `__Host-`, exact `Path=/`, `HttpOnly`, `Secure`, and no `Domain`, and the server reads **only** those `__Host-` names.
     - On plain **`http://` loopback** issuers: all three cookies omit `__Host-` and `Secure` (`tapestry_mcp_pair` with `Path=/; HttpOnly; SameSite=Lax`; `tapestry_mcp_pair_csrf_<id16>` with `Path=/oauth/pair; HttpOnly; SameSite=Strict`; `tapestry_mcp_consent_<id16>` with `Path=/oauth/authorize; HttpOnly; SameSite=Strict`).
   - **Loopback port-sharing caveat:** Per RFC 6265 §8.5, cookies are scoped by host, not port. On plain `http://127.0.0.1:<port>`, any other web service the owner's browser visits on `127.0.0.1` on another port receives `tapestry_mcp_pair`. That gives a hostile local service the cookie factor only (approval still requires the owner's NIP-07 signature). Hosted or tunnelled `https://` deployments use `__Host-` with `Secure` and are not affected.

### Decision 4 — Per-caller rate limits, isolated owner lanes, client cap, and proxy IP header

- **Option 4A — Separate bounded `owner` and `caller` token-bucket maps per route, IPv6 `/64` grouping, LRU caller eviction, fair unused-client eviction, and strict loopback-only proxy IP header allowlist.**
  - `owner` lane (capped at 256 entries per route): keyed by verified live owner credentials — `paired:<browserId>` on `authorize` and `consent`; `grant:<grantId>` for live refresh tokens on `token`; `authcode:<clientId>` for live unused authorization codes on `token`; `pair:<tokenId>` for live pairing links and pending pairing challenges on `pair`. Authenticated `/mcp` calls are not subject to OAuth rate limits. (`/oauth/register` has no browser-cookie owner lane because dynamic registration runs from the client process, not the owner's browser.)
  - `caller` lane (capped at 1,024 entries per route): keyed by canonicalized peer IP (IPv4, `::1`, or IPv6 grouped to `/64` so one host cannot rotate addresses in its subnet). Uses refilled-bucket pruning plus **LRU eviction** (no shared `__overflow__` bucket that a flood could poison to lock out fresh honest callers).
  - `TAPESTRY_MCP_CLIENT_IP_HEADER`: unset by default (ignores all forwarded headers). Accepted **only** when: (1) `TAPESTRY_MCP_PUBLIC_URL` is a non-loopback `https://` origin, (2) bind host is loopback (`127.0.0.1`, `::1`, or `localhost`, preventing direct external callers from bypassing the proxy and spoofing the header), and (3) the header name is in the single-value proxy-overwritten allowlist (`cf-connecting-ip`, `true-client-ip`, `fly-client-ip`, `fastly-client-ip`, `x-real-ip`; refuses `X-Forwarded-For` and `Forwarded`). When a public `https://` URL is served on loopback without `TAPESTRY_MCP_CLIENT_IP_HEADER`, the server logs a startup warning noting that unauthenticated `/oauth/register` callers behind the proxy share the loopback bucket.
  - **Fair unused-client eviction (`src/oauth/store.js`):** Unused dynamic client registrations expire after `10` minutes (`unusedClientTtlMs`). If the client table reaches `maxClients` (`100`) and unused entries exist, `saveClient` evicts the oldest unused client belonging to the caller key holding the most unused entries (tie-breaking by oldest `registeredAt`), keeping total entries `<= maxClients` without returning `503` to honest clients. Active clients that have completed a token exchange (`lastUsedAt !== null`) are never evicted and enforce the hard `maxClients` cap.
- **Option 4B — Trust `X-Forwarded-For` or share an overflow bucket.**
  - *Cons:* Client-appended lists and shared overflow buckets allow trivial limit bypass or honest-caller lockout.

We chose **Option 4A**.

### Decision 5 — Hardening (token order, whole-fetch CIMD deadline, consent UX, tunnel guard, store safety)

- **Code-first `/oauth/token` and whole-fetch CIMD deadline (`src/oauth/router.js`, `src/oauth/clients.js`):**
  - `POST /oauth/token` (`authorization_code`) peeks the stored authorization code **before** calling `clients.resolveClient`. Unknown, replayed, expired, revoked, or mismatched-URL-client codes never trigger outbound DNS or HTTPS calls.
  - CIMD fetches enforce one shared overall wall-clock deadline (`5 s` default) spanning **both** DNS resolution (using `dns.promises.Resolver` / c-ares with `cancel()` on timeout so slow DNS never blocks libuv's threadpool) and pinned HTTPS response reading. Owner-lane CIMD fetches (paired `GET /oauth/authorize` and live-code `POST /oauth/token`) use a separate in-flight concurrency pool from non-owner fetches. Canonical IPv6 parsing blocks `::/96`, IPv4-mapped private ranges (`::ffff:0:0/96`), IPv4-translated (`::ffff:0:0:0/96`), NAT64 (`64:ff9b::/96`, `64:ff9b:1::/48`), discard (`100::/64`), Teredo (`2001::/32`), documentation (`2001:db8::/32`), 6to4 (`2002::/16`), ULA (`fc00::/7`), link-local (`fe80::/10`), site-local (`fec0::/10`), and multicast (`ff00::/8`).
- **Consent page warning and activation delay (`src/oauth/consent.js`):**
  - Strip controls, bidi/zero-width characters, and double quotes from `client_name` (60-char cap) and place `Send access to <redirectUri>.` first in the signed grant words.
  - Show a prominent warning stating to approve **only** if you started this sign-in yourself just now in your own MCP client (with timestamp) and to press Deny if a link or another website brought you there.
  - Render `#approve-btn` initially `disabled`, enabling it only after `1.5 s` (`1500 ms`) of continuous visible and focused page time (mitigating double-click hijacks). Document that owners must never configure their NIP-07 extension to auto-approve kind `27235` events for this server's origin.
- **Loopback Host-rewriting tunnel guard (`src/http.js`):** On a loopback-only server (`publicIsLoopback`), refuse (`403 access_denied`) requests carrying proxy/tunnel headers (`CF-Connecting-IP`, `CF-Ray`, `CF-Visitor`, `True-Client-IP`, `Fly-Client-IP`, `Fastly-Client-IP`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`, `X-Forwarded-Server`, `X-Real-IP`, `Forwarded`, `Via`, `ngrok-*`) or a non-loopback `Origin`/`Referer`. (This is defense-in-depth alongside host validation and pairing.)
- **Fail-closed store, side-file sync, CLI locks, replay race, max grant age (`src/oauth/store.js`, `src/oauth/tokens.js`, `src/grants.js`):**
  - Refuse to start on damaged main store files (`[]`, `null`, unknown version, malformed table shape, corrupt JSON) without overwriting the file. Treat missing or non-finite `expiresAt` as expired everywhere.
  - Parse and validate `.revoked.json` and `.pair-tokens.json` before recording their stat stamps so malformed side files fail closed on every request until repaired.
  - Serialize CLI side-file writes with an exclusive `0600` lockfile (`STALE_LOCK_MS = 3 s` < `LOCK_TIMEOUT_MS = 10 s`) using atomic rename-based stale lock takeover.
  - `consumeAuthCode` records `replayDetected: true` on reuse even before `grantId` is attached; `setAuthCodeGrant` revokes immediately if `replayDetected`.
  - Immutable `maxExpiresAt` (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`, default 90 days) caps all access and refresh tokens across rotations, with a `createdAt + maxGrantAgeSec` fallback for upgraded v2 grants.

## Decision

We chose **Options 1A, 2A, 3 (scheme-aware `__Host-` + `SameSite=Lax`/`Strict`), 4A, and 5**.

## Decisions for the owner

Alongside the open items in ADR `mcp-server/0003`:

1. **Pairing lifetimes and caps:** One-time link TTL `300` s default, hard maximum `3600` s (`TAPESTRY_MCP_PAIR_LINK_TTL_SEC` / `--ttl`); paired browser cookie TTL 30 days (`TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC`); max paired browsers `20` (`TAPESTRY_MCP_MAX_PAIRED_BROWSERS`); max unredeemed links in inbox `20`.
2. **Maximum grant age:** 90 days default (`TAPESTRY_MCP_MAX_GRANT_AGE_SEC`), immutable across refresh rotations.
3. **Opt-in proxy IP header:** `TAPESTRY_MCP_CLIENT_IP_HEADER` stays unset by default and is accepted only for allowlisted single-value proxy-overwritten headers on a loopback-bound server with a non-loopback `https://` `TAPESTRY_MCP_PUBLIC_URL`.
4. **Stranger-started sign-in / `claude.ai` verification:** Confirm how `claude.ai` handles an authorization callback whose `state` belongs to another account before any public-internet exposure (see below).

## Open risks and untested areas

1. **Stranger-started sign-in finished in the owner's paired browser (untested against `claude.ai`):** Because the pairing cookie uses `SameSite=Lax` so cross-site redirects from remote clients arrive paired, a stranger who starts a sign-in (with a listed callback such as `claude.ai`) and lures the owner's paired browser to that authorize URL will produce a consent page whose wording matches a normal sign-in. The consent page warning, `1.5 s` visible/focused delay, and warning never to auto-approve kind `27235` reduce accidental approval. Once approved, the code redirects in the owner's browser to the listed callback with the stranger's `state`. Whether `claude.ai` binds `state` to the browser session that initiated the flow — or attaches the connection to the stranger's account — **has not been tested against `claude.ai`**.
2. **Shared `/oauth/register` bucket behind a tunnel when `TAPESTRY_MCP_CLIENT_IP_HEADER` is unset:** Behind a reverse proxy or tunnel without `TAPESTRY_MCP_CLIENT_IP_HEADER`, every unauthenticated `/oauth/register` caller shares the proxy's loopback socket bucket (`10/min` default), so a flood can delay new DCR registrations while it runs. Configuring `TAPESTRY_MCP_CLIENT_IP_HEADER` to the proxy-overwritten header (for example `CF-Connecting-IP` behind Cloudflare Tunnel) isolates remote DCR callers. Existing grants, `/mcp`, refresh, live pairing links, paired approvals, and CIMD sign-ins stay unaffected regardless.
3. **Real browsers, NIP-07 extensions, and real tunnels:** All tests ran over loopback HTTP/HTTPS against fake instances and test keys. Real browser cookie delivery (`SameSite=Lax` across cross-site redirects, Safari on loopback HTTP, `__Host-` behind TLS termination), real NIP-07 prompts, and real `cloudflared`/proxy setups have not yet been run end-to-end.

## Consequences

- **What this enables:** A stranger running a server-side relay (fetching `/oauth/authorize` from their own machine and submitting a relayed owner signature) can no longer obtain an authorization code or tokens; link scanners, unfurlers, and strangers without the owner's Nostr key cannot pair or burn a pairing link; revoking a browser revokes its grants at once; an unauthenticated flood cannot lock out the owner's existing grants, `/mcp`, token refresh, live pairing links, paired approvals, or CIMD sign-ins — and with `TAPESTRY_MCP_CLIENT_IP_HEADER` behind a loopback-bound proxy, cannot lock out new DCR registrations via the rate limit, client cap, IPv6 rotation, or an overflow bucket; CIMD fetches have a whole-fetch deadline including DNS and cannot be triggered via `/oauth/token` without a live code.
- **What this constrains:** Every browser used to approve OAuth sign-ins must first open a one-time pairing link and sign once with an allowed owner NIP-07 key.
- **New debt and stopgaps (each named with its replacement):**
  - **Stopgap — CLI-only `FilePairingIssuer` (`clients/mcp/src/pair.js`):** Appropriate for self-hosted boxes; replaced or supplemented behind `PairingLinkIssuer` by a hosted brain's admin page calling `createStorePairingIssuer` without changing the approval check.
  - **Stopgap — Locked side-file IPC (`<store>.pair-tokens.json`, `<store>.revoked.json` + `.lock`):** Needed only while `FileOAuthStore` is single-process; replaced by direct transactional writes when `FileOAuthStore` is swapped behind `OAuthStore` for a shared database.
  - **Stopgap — In-memory per-caller rate limiter and CIMD caches:** Per-process only; replaced behind the `limits.js` / `clients.js` seams by shared storage or edge-proxy limits in multi-replica deployments.
- **Firmware reinstall required?** No: no concept definitions change.

## Implementation notes

- `clients/mcp/src/oauth/pairing.js` — `PairingLinkIssuer`, `createFilePairingIssuer`, `createStorePairingIssuer`, `createPairingService` (`GET` challenge page + NIP-98 `POST` verification, `MAX_PAIR_LINK_TTL_SEC = 3600`, `userAgent` & `pubkey` tracking, scheme-aware `__Host-` cookies).
- `clients/mcp/src/pair.js` — `runPairCommand` for `tapestry-mcp pair [list | revoke <id>]`.
- `clients/mcp/bin/tapestry-mcp.js` — dispatches `pair` subcommand.
- `clients/mcp/src/http-config.js` — pairing/grant-age settings, `3600 s` link TTL cap, strict loopback-only allowlisted `TAPESTRY_MCP_CLIENT_IP_HEADER`.
- `clients/mcp/src/oauth/store.js` — `STORE_VERSION = 3`, pending pairing table, `peekPairingToken`/`getAuthCode`, cascading browser-to-grant revocation, fair unused-client eviction (10-min unused TTL), damaged-store refusal, finite-expiry guards, fail-closed side files, atomic stale-lock takeover, non-evicting full pairing inbox refusal.
- `clients/mcp/src/oauth/limits.js` — IPv6 `/64` grouping, LRU caller eviction (no overflow bucket), isolated owner lanes, `ALLOWED_CLIENT_IP_HEADERS`, rightmost header extraction.
- `clients/mcp/src/oauth/clients.js` — whole-fetch deadline spanning c-ares DNS + pinned HTTPS, separate owner/other in-flight pools, negative cache, canonical IPv6 SSRF checks.
- `clients/mcp/src/oauth/consent.js` — self-initiated warning, 1.5 s visible/focused approve delay, sanitized redirect-first grant text, scheme-aware `__Host-` CSRF cookie, `pairingId` binding.
- `clients/mcp/src/oauth/tokens.js` & `clients/mcp/src/grants.js` — `pairingId` on codes/grants, revoked-browser auth-code check, `maxGrantAgeSec` ceiling with v2 fallback, `peekAuthCode`.
- `clients/mcp/src/oauth/router.js` & `clients/mcp/src/http.js` — `GET`/`POST /oauth/pair`, code-first `/oauth/token`, startup warning for tunnel without `TAPESTRY_MCP_CLIENT_IP_HEADER`, expanded loopback tunnel denylist.
- `test/helpers/oauthStoreContract.js` & `test/mcp-server-http.test.js` — store contract and HTTP contract tests.

## Out of scope

- A hosted brain's admin UI page for displaying pairing links (only the `PairingLinkIssuer` seam is defined here).
- Multi-replica shared OAuth/rate-limit stores (only the `OAuthStore` and limiter seams are maintained here).
- Remote write operations over HTTP (still refused at startup) and instance-side read-only roles (ADR `mcp-server/0004`).
