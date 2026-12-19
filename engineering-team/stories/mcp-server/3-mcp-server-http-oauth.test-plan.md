# Test Plan: Streamable HTTP transport with OAuth 2.1 and NIP-07 consent (mcp-server #3)

- **Story:** `engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md`
- **ADR:** `engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md`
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
| **F** (Full OAuth + MCP flows) | `F1`–`F4` | End-to-end `@modelcontextprotocol/client` flow via RFC 7591 dynamic registration; end-to-end flow via HTTPS Client ID Metadata Document (plus CIMD mismatch & SSRF refusal); `TAPESTRY_MCP_WRITES` gating (`off` and `phase-1`) unchanged over HTTP; consent denial redirect with `error=access_denied` and `iss` | AC1, AC3, AC4, AC6; ADR 0003 D1–D5 |
| **K** (Tokens, audience, rotation & store) | `K1`–`K6` | Audience/resource binding (`invalid_target` on wrong resource, token from second server refused, token in shared store with different resource refused by audience gate); tampered/unknown token `401`; short-lived access token expiry `401`; refresh token rotation & reuse-triggered grant revocation; authorization code replay revokes grant; store file mode `0600` (`0700` dir) with zero plaintext codes/tokens/event ids on disk | AC5; ADR 0003 D4, D5 |
| **R** (Authorization, PKCE & consent refusals) | `R1`–`R7` | Unregistered/mismatched `redirect_uri` refused `400` without redirecting; missing or `plain` PKCE refused, wrong `code_verifier` refused; non-allowed signer pubkey refused `403`; bad signature, wrong kind, wrong challenge, wrong content, stale timestamp refused; replayed consent signature refused (same request & new request); expired authorization code refused; invalid dynamic registration metadata refused | AC3, AC4; ADR 0003 D3, D4 |
| **A** (No token passthrough, pins & startup) | `A1`–`A3` | Upstream instance request log shows only `/api/auth/*` and `/api/tapestry/*`, zero `Authorization` headers, and zero occurrences of client tokens; `@modelcontextprotocol/node` pinned to `2.1.3`, transport boundary separation (`src/http.js` vs `src/stdio.js` vs `src/server.js`), README docs; invalid transport / non-loopback public URL / invalid allowed pubkeys exit non-zero cleanly | AC1, AC6; ADR 0003 D1, D5 |

## Mutation checks (manual, not committed)

1. Break the token audience check (`src/oauth/tokens.js`) -> `K1` fails; restore.
2. Break the PKCE `S256` verification (`src/oauth/crypto.js` / `src/oauth/tokens.js`) -> `R2` fails; restore.
3. Break the consent allowed-pubkey check (`src/oauth/consent.js`) -> `R3` fails; restore.

## Added after review

- `A3`'s bad-pubkey case runs with the owner key and matches the parser's own message, so the owner default can't answer for it.
- `A4`: every HTTP start-up setting the server cannot use (unknown option, public URL with a path or query or on http off loopback, bad hex or npub pubkeys, TTLs of zero, below zero or not a number, ports out of range or not a number, a boolean that is neither) stops it with exit 2 before it listens, naming the setting.
