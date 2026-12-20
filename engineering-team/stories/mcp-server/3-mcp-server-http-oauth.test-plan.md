# Test Plan: Streamable HTTP transport with OAuth 2.1 and NIP-07 consent (mcp-server #3)

- **Story:** `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md`
- **ADRs:** `engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md`, `engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md`
- **Suite:** `test/mcp-server-http.test.js` (registered in `test/registry.js`; runs standalone via `node test/mcp-server-http.test.js`)

## Test boundary & isolation

- Starts throwaway `test/helpers/externalCliServer.js` children on ephemeral loopback ports (both fixture catalogs and
  the real `src/operations/catalog`).
- Starts `clients/mcp/bin/tapestry-mcp.js --http` as child processes on `127.0.0.1:0` with isolated temporary
  `TAPESTRY_HOME` and `HOME` directories and a stripped environment (`PATH` plus explicit test settings).
- Drives the server strictly from outside over loopback HTTP using `@modelcontextprotocol/client` (`Client`,
  `StreamableHTTPClientTransport`) and `fetch`.
- Generates throwaway Nostr keys and an ephemeral loopback TLS certificate (for Client ID Metadata Document HTTPS tests)
  inside temp directories cleaned up in `finally`.

## Case matrix

| Group | Cases | Coverage | AC / ADR |
|---|---|---|---|
| **D** (Discovery & challenges) | `D1`–`D4` | Unauthenticated `401` with `WWW-Authenticate: Bearer … resource_metadata="…"`, RFC 9728 PRM (`/mcp` and root, omitting `offline_access`), RFC 8414 AS metadata (`S256`, `offline_access`, `client_id_metadata_document_supported`, `authorization_response_iss_parameter_supported`), Host header DNS-rebinding guard (`403`), `404` on unknown routes, owner-default vs admin-requires-config allowed pubkeys | AC2, AC4; ADR 0003 D2, D3 |
| **F** (Full OAuth + MCP flows) | `F1`–`F4` | End-to-end `@modelcontextprotocol/client` flow via RFC 7591 dynamic registration; end-to-end flow via HTTPS Client ID Metadata Document (plus CIMD mismatch & SSRF refusal); writes over HTTP refused at start-up and a write call refused as not offered; consent denial redirect with `error=access_denied` and `iss` | AC1, AC3, AC4, AC6; ADR 0003 D1–D5 |
| **K** (Tokens, audience, rotation & store) | `K1`–`K6` | Audience/resource binding (`invalid_target` on wrong resource, token from second server refused, token in shared store with different resource refused by audience gate); tampered/unknown token `401`; short-lived access token expiry `401`; refresh token rotation & reuse-triggered grant revocation; authorization code replay revokes grant; store file mode `0600` (`0700` dir) with zero plaintext codes/tokens/event ids on disk | AC5; ADR 0003 D4, D5 |
| **R** (Authorization, PKCE & consent refusals) | `R1`–`R7` | Unregistered/mismatched `redirect_uri` refused `400` without redirecting; missing or `plain` PKCE refused on a page, wrong `code_verifier` refused; non-allowed signer pubkey refused `403`; twenty approvals each wrong in one field (signature, kind 22242 or 1, a `challenge` tag, `u` server or path, two `u` tags, method, payload, words, 2 minutes either side, body challenge, client, redirect, scope, resource, no header, event in the body) refused, each spending the request; replayed approval refused (same and new request) and ten parallel posts give one code; expired authorization code refused; invalid dynamic registration metadata refused | AC3, AC4; ADR 0003 D3, D4, D6 |
| **A** (No token passthrough, pins & startup) | `A1`–`A4` | Upstream instance request log shows only `/api/auth/*` and `/api/tapestry/*`, zero `Authorization` headers, and zero occurrences of client tokens; `@modelcontextprotocol/node` pinned to `2.1.3`, transport boundary separation (`src/http.js` vs `src/stdio.js` vs `src/server.js`), README docs; invalid transport / non-loopback public URL / invalid allowed pubkeys exit non-zero cleanly | AC1, AC6; ADR 0003 D1, D5 |

| **C** (Consent page and approval) | `C1`–`C4` | The page states graph, read only and tool count, marks the name unverified, shows the whole redirect in punycode and an app scheme as an app, escapes, forbids framing, runs by nonce, sets an HttpOnly SameSite=Strict cookie; a redirect with user info is refused; the approval POST needs `Origin`, the per-request token in body and cookie, and JSON (deny too), and a refused cross-site post leaves the request open; an approval fails the instance's own login handler and the instance's sign-in event (kind 22242 or 27235) fails as an approval; pending requests expire and are capped | AC4, AC5; ADR 0003 D4, D6, D7 |
| **L** (Limits) | `L1`–`L4` | Per-route rate limits (register, authorize, consent, token) with 429 and `Retry-After`, untouched by forwarded headers; body caps (16 KiB OAuth, 1 MiB `/mcp`); registration bounds (content type, 5 redirects, 200-character name, grant and response types, http off loopback, client cap); grant cap answered 503 | AC5; ADR 0003 D3, D5, D7 |
| **W** (Redirect allowlist) | `W1`–`W3` | No start on a public URL without the allowlist, and bad entries refused; registrations and metadata documents outside it refused; the any-port loopback rule only when listed, only its host and path; a URI taken off the list ends for clients registered before | AC3; ADR 0003 D3 |
| **G** (Grants) | `G1` | `grants list` (plain and `--json`) and `grants revoke <id>` against a running server: exactly the revoked grant's token stops at once, its refresh token is refused, unknown ids and subcommands fail | AC5; ADR 0003 D5 |
| **S** (Store contract) | `S1` | `FileOAuthStore` passes `test/helpers/oauthStoreContract.js` (interface, copies, own-property lookup, caps, unused-client expiry, pending take-once and expiry, atomic code redemption, single rotation with reuse revocation, refusal leaves the token, revocation ends access tokens); a 0755 directory is made 0700; the revocation file reaches a live store | AC5; ADR 0003 D4 |
| **T** (Token gates) | `T1`–`T3`, `U1` | Codes bound to client, redirect and resource, unknown client refused at the token endpoint; refresh expiry, client, resource, scope narrowing and widening, no refresh without `offline_access` or the refresh grant, a token without `mcp` refused at `/mcp`; authorize refusals on a page; a key removed from the allowlist ends its codes, tokens and refresh tokens; the token service refuses revoked, orphaned, expired, other-audience and no-longer-allowed tokens whatever the store holds | AC5; ADR 0003 D4, D5 |
| **O, D5, M3** | `O1`, `D5`, `M3` | Foreign `Origin` on `/mcp` refused; on a public URL only that host is served; metadata documents fetched from the pinned address, capped, status 200 only, bad shapes never fetched, failures never echo upstream text | AC2, AC3; ADR 0003 D2, D3 |
| **P** (Browser pairing & cookies) | `P1`–`P5` | Unpaired browser refused `403` on GET/POST (no code, no CIMD fetch, no pending slot), cross-browser POST refused; `GET /oauth/pair` never pairs or spends a link (including link previewers and `X-Moz: prefetch`), `POST /oauth/pair` requires Origin, CSRF and allowed owner NIP-07 signature, single-use even in parallel, synced-then-expired check, `--ttl <= 3600` cap, full-inbox refusal; `pair list` (`pubkey`/`user_agent`) and `pair revoke` live without restart cascading to approved grants and unexchanged codes, browser expiry and cap; `SameSite=Lax` vs `Strict` and scheme-aware `__Host-` + `Secure` + exact `Path=/` on `https://` vs loopback `http://`; `PairingLinkIssuer` seam identical across file and store issuers | AC4, AC5; ADR 0006 D1–D3 |
| **N, M1, V1** (Per-caller limits & hardening) | `N2a`–`N2b`, `N3`–`N9`, `M1`, `V1` | Flood leaves paired owner unaffected across `/mcp`, refresh, pairing, and paired sign-in; IPv6 `/64` grouping, LRU caller eviction (no overflow bucket), refill rate, strict loopback-only allowlisted `TAPESTRY_MCP_CLIENT_IP_HEADER`, fair unused-client eviction; `/oauth/token` checks code before client resolution (zero fetches for junk/replayed/mismatched URLs), whole-fetch CIMD deadline including DNS, separate owner CIMD slots, negative cache, canonical IPv6 SSRF blocks; loopback tunnel guard; consent warning & 1.5 s delay + sanitized redirect-first text; fail-closed side files and damaged-store startup refusal; atomic code-replay race; concurrent CLI lockfiles with atomic stale takeover; absolute maximum grant age with v2 fallback; revoke-then-refresh, multi-cookie CSRF, any-port query refusal, unknown decision refusal | AC2–AC5; ADR 0006 D4–D5 |

## Mutation checks (manual, not committed)

A mutation run disables each gate in turn in a copy of the tree and runs this suite; every gate must break a test.
The set covers every check in `src/http.js`, `src/http-config.js`, `src/config.js`, `src/grants.js` and each module of
`src/oauth/`.

## Added after review

- `A3`'s bad-pubkey case runs with the owner key and matches the parser's own message, so the owner default can't answer for it.
- The security review's findings were fixed with groups C, L, W, G, S, T, O, M3 and D5, and with R4, R5 and F3 rewritten.
- `A4`: every HTTP start-up setting the server cannot use (unknown option, public URL with a path or query or on http off loopback, bad hex or npub pubkeys, TTLs of zero, below zero or not a number, ports out of range or not a number, a boolean that is neither, writes over HTTP, a public URL with no redirect allowlist, a bad allowlist entry, a rate limit for no route or of zero, a store cap that is no number) stops it with exit 2 before it listens, naming the setting.
