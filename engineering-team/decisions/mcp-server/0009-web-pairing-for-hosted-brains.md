# ADR 0009: Web pairing for hosted brains (off by default)

- **Status:** Proposed — merging the pull request that holds this record does not accept it. Maintainers accept a decision record in a separate change.
- **Date:** 2026-12-22
- **Story:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.md`
- **Amends / builds on:** `engineering-team/decisions/mcp-server/0006-http-server-hardening.md` (browser pairing and `PairingLinkIssuer`)

## Context

ADR `0006` introduced one-time browser pairing so that a remote MCP assistant cannot open `/oauth/authorize` in an arbitrary browser without prior owner pairing. Today, a pairing link is created by running `tapestry-mcp pair` in a terminal on the host that runs the MCP server (`createFilePairingIssuer`). That works for self-hosted machines, where the operator has shell access.

On a hosted brain, the owner has no terminal on the host running `clients/mcp`. ADR `0006` anticipated this by separating `PairingLinkIssuer` from `createPairingService` and shipping `createStorePairingIssuer` (`clients/mcp/src/oauth/pairing.js`) wired to the in-process `OAuthStore`, leaving it unused until a web page calls it.

Tapestry's own instance login is deliberately out of scope here. This proposal adds a self-contained, opt-in web pairing route inside `clients/mcp` that requires zero changes to the Tapestry instance or its login.

## Decision

Add an opt-in web pairing flow inside `clients/mcp`, controlled by `TAPESTRY_MCP_WEB_PAIRING=off|on` (default `off`).

1. **Off by default.** When `TAPESTRY_MCP_WEB_PAIRING` is unset or `off`, `GET /oauth/pair/start` and `POST /oauth/pair/start` do not exist (they return `404`), and the "This browser is not paired" page continues to instruct the operator to run `tapestry-mcp pair`. Any invalid value stops the server at startup with exit code `2` naming `TAPESTRY_MCP_WEB_PAIRING`.
2. **Terminal route stays intact.** Turning `TAPESTRY_MCP_WEB_PAIRING=on` never disables `tapestry-mcp pair`, `tapestry-mcp pair list`, or `tapestry-mcp pair revoke`. Both issuers feed the same `OAuthStore` and the same `POST /oauth/pair` verification path.
3. **Self-service issuance via `createStorePairingIssuer`.** When `TAPESTRY_MCP_WEB_PAIRING=on`:
   - The "This browser is not paired" page on `/oauth/authorize` links directly to `/oauth/pair/start` in plain language and does not tell the person to run a terminal command.
   - `GET /oauth/pair/start` serves a non-cacheable, non-frameable (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) plain-language page with a short-lived pending challenge (`request_id`, `challenge`, per-request `SameSite=Strict` CSRF cookie) and a visible-and-focused 1.5-second arming delay on the button.
   - Pressing the button sends `POST /oauth/pair/start` (`Origin === issuer`, `Content-Type: application/json`, matching CSRF cookie + body, and a NIP-98 `kind: 27235` event signed by a pubkey in `TAPESTRY_MCP_ALLOWED_PUBKEYS` bound to `u = <issuer>/oauth/pair/start`, `method = POST`, `payload = sha256(body)`, and the single-use words shown on the page).
   - On verification, the server calls `createStorePairingIssuer({ store, publicOrigin: issuer, defaultTtlSec }).issuePairingLink(...)` and returns the one-time pairing `url` and separate 8-character `code` (`XXXX-XXXX`) in the JSON response. The page displays both clearly with a button to open the link, which runs the unchanged two-step `/oauth/pair` verification (`GET /oauth/pair?token=...` followed by `POST /oauth/pair` with the 8-character code and a second owner confirmation).

## Answers to the three design questions

### 1. What proves that the person at the page is the owner?

The person proves ownership by confirming a single-use challenge on `POST /oauth/pair/start` with a cryptographic signature (`kind: 27235`) whose public key is listed in `TAPESTRY_MCP_ALLOWED_PUBKEYS` (the same owner allowlist that gates `/oauth/pair` and `/oauth/authorize`). The signature is bound to the exact endpoint URL (`<issuer>/oauth/pair/start`), HTTP method (`POST`), SHA-256 hash of the JSON body (containing the single-use `request_id`, `challenge`, and `csrf`), a fresh timestamp (±120 s), and explicit confirmation text naming `<issuer>` and the start-request id. Same-origin `Origin` and a `SameSite=Strict` `HttpOnly` CSRF cookie bind the POST to the page loaded from `<issuer>`.

No change to Tapestry's instance login is needed or made.

### 2. What can an attacker who has the link do, and what can't they do?

All four protections of ADR `0006` stay intact on `/oauth/pair`:
- **300-second one-time link TTL** (configurable, capped at 3600 s);
- **Separate 8-character pairing code** (`XXXX-XXXX`, 40 bits, never placed in the URL, stored only as a token-keyed SHA-256 hash);
- **Wrong-code attempt limit** (5 failures per minute per caller and link, evaluated only *after* a valid owner signature so a link holder cannot lock out the owner);
- **Owner confirmation required on `POST /oauth/pair`** (same-origin `Origin`, `SameSite=Strict` CSRF cookie, and an allowed owner's signature before the link is consumed or a pairing cookie is issued).

Therefore:
- **What an attacker who only obtains the pairing link CAN do:** load `GET /oauth/pair?token=...` (seeing the bridge URL and confirmation words, without consuming the link or learning the pairing code) up to the per-link rate limit.
- **What that attacker CANNOT do:** pair their browser, guess or brute-force the 8-character code (blocked before code checking because they lack an allowed owner's signature), consume or burn the link, advance the owner's wrong-code counter, pair with a stranger's key (`403 access_denied`), or reuse a spent or expired link (`400`).

### 3. How does this differ from the terminal route, and what does it give up?

With the terminal route (`tapestry-mcp pair`), issuing a pairing link requires **shell access to the host** running `clients/mcp`. That acts as an **out-of-band factor** separate from the browser's NIP-07 extension: even if a phishing page tricked an owner into clicking Approve on a NIP-07 prompt, the attacker could never obtain a pairing link without also compromising the server host.

Self-service web pairing gives up that out-of-band host factor. Issuance and redemption now rely on the **same single factor** (the owner's browser approval extension):
- Because NIP-07 (`window.nostr.signEvent`) does not bind signatures to the browser's real page origin (`window.location.origin`), a **server-side phishing relay** could proxy both steps if the owner visits an attacker's lookalike site and blindly approves **two** distinct extension prompts whose visible text names the real bridge origin (`Start pairing a browser on <issuer>...`, then `Pair this browser on <issuer>...`).
- Mitigations in this design:
  1. Off by default (`TAPESTRY_MCP_WEB_PAIRING=off`), so self-hosted operators keep the out-of-band terminal guarantee unless they explicitly opt in.
  2. Two distinct, explicit confirmation prompts (issuance on `/oauth/pair/start`, then redemption on `/oauth/pair` with the 8-character code) plus a 1.5-second visible-and-focused arming delay to discourage reflex clicking.
  3. All existing caps (`maxPairingTokens`, `maxPairedBrowsers`), rate limits (`pair` route), non-frameable headers (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), and `tapestry-mcp pair list` / `pair revoke` visibility remain active.

**Named stopgap and replacement:** Using the NIP-07 browser extension as the proof on `/oauth/pair/start` (and `/oauth/pair`) is a named stopgap for hosted deployments without a terminal. Because `PairingLinkIssuer` (`createStorePairingIssuer`) and the route handler are isolated behind `TAPESTRY_MCP_WEB_PAIRING`, the proof check on `/oauth/pair/start` can be replaced on its own — without touching `/oauth/authorize`, `/oauth/token`, or `/mcp` — by either:
- **Origin-bound WebAuthn passkeys** (which bind the browser's real TLS origin cryptographically in `clientDataJSON.origin`, closing the phishing-relay gap), or
- A hosted control-plane operator session calling `createStorePairingIssuer` directly.

## Consequences

- **Positive:** Owners of hosted brains without shell access can pair a browser from a plain-language web page using `createStorePairingIssuer`, with zero changes to Tapestry's instance login and zero impact on existing self-hosted deployments while the flag stays `off`.
- **Positive:** All four ADR `0006` protections on `/oauth/pair` remain unchanged, and the terminal `tapestry-mcp pair` route continues to work alongside web pairing.
- **Negative / trade-off:** Turning `TAPESTRY_MCP_WEB_PAIRING=on` removes the out-of-band host-shell factor from link issuance, leaving single-factor NIP-07 approval vulnerable to an interactive two-step phishing relay until replaced by origin-bound passkeys or a control-plane session.
- **Reversibility:** Setting `TAPESTRY_MCP_WEB_PAIRING=off` (the default) immediately removes `/oauth/pair/start` (`404`) and restores the terminal-only prompt without altering any stored paired browsers or grants.
