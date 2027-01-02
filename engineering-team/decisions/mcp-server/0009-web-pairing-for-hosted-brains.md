# ADR 0009: Web pairing for hosted brains (off by default)

**Overtaken for hosted brains (2027-01-01, Proposed)** by ADRs `security-auth-exposure/0020` and `brain-home/0010`: there the owner lets an assistant in on the brain, with a passkey. `TAPESTRY_MCP_WEB_PAIRING` stays off on a hosted brain. What this record says stays for a brain that someone runs themselves.

- **Status:** Proposed — merging the pull request that holds this record does not accept it. Maintainers accept a decision record in a separate change.
- **Date:** 2026-12-22
- **Story:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.md`
- **Amends / builds on:** `engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md` (browser pairing and `PairingLinkIssuer`), `engineering-team/decisions/mcp-server/0010-owner-management-page.md` (owner management page)

## Context

ADR `0006` introduced one-time browser pairing so that a remote MCP assistant cannot open `/oauth/authorize` in an arbitrary browser without prior owner pairing. Today, a pairing link is created by running `tapestry-mcp pair` in a terminal on the host that runs the MCP server (`createFilePairingIssuer`). That works for self-hosted machines, where the operator has shell access.

On a hosted brain, the owner has no terminal on the host running `clients/mcp`. ADR `0006` anticipated this by separating `PairingLinkIssuer` from `createPairingService` and shipping `createStorePairingIssuer` (`clients/mcp/src/oauth/pairing.js`) wired to the in-process `OAuthStore`, leaving it unused until a web page calls it.

Tapestry's own instance login is deliberately out of scope here. This proposal adds an opt-in web pairing route inside `clients/mcp` that requires zero changes to the Tapestry instance or its login.

## Decision

Add an opt-in web pairing flow inside `clients/mcp`, controlled by `TAPESTRY_MCP_WEB_PAIRING=off|on` (default `off`).

1. **Off by default, and requires the owner management page.** When `TAPESTRY_MCP_WEB_PAIRING` is unset or `off`, `GET /oauth/pair/start` and `POST /oauth/pair/start` do not exist (`404`), and the unpaired page continues to instruct the operator to run `tapestry-mcp pair`. Turning `TAPESTRY_MCP_WEB_PAIRING=on` requires `TAPESTRY_MCP_OWNER_PAGE=on` (ADR `0010`); starting with web pairing on and the owner management page off stops at startup with exit code `2` naming `TAPESTRY_MCP_OWNER_PAGE`, so a hosted owner always has a way to inspect and remove paired browsers without a terminal. Any invalid value stops startup with exit code `2` naming `TAPESTRY_MCP_WEB_PAIRING`.
2. **Terminal route stays intact and isolated.** Turning `TAPESTRY_MCP_WEB_PAIRING=on` never disables `tapestry-mcp pair`, `tapestry-mcp pair list`, or `tapestry-mcp pair revoke`. `GET /oauth/pair/start` is stateless: it mints an ephemeral HMAC-signed, short-lived, page-bound token through the shared `clients/mcp/src/oauth/page-token.js` module (shared with `/oauth/owner` and replaceable alone) and allocates zero server-side state on page load. Only confirmed owner submissions enter the bounded single-use spent-token map (4,096 entries, pruned on expiry, failing closed `503` if full), and `/oauth/pair/start` uses a dedicated `pair_start` rate-limit route so start-page traffic never consumes slots or rate-limit allowance needed by terminal pairing links on `/oauth/pair`.
   - **When no proxy is named:** With a non-loopback public URL and `TAPESTRY_MCP_OWNER_PAGE=on` (required for `TAPESTRY_MCP_WEB_PAIRING=on`), startup refuses to start unless `TAPESTRY_MCP_TRUSTED_PROXY` and `TAPESTRY_MCP_CLIENT_IP_HEADER` are named (ADR `0010`). On a local loopback server with no proxy named, callers share the single socket's `pair_start` rate-limit bucket, so heavy traffic on `/oauth/pair/start` can delay new starts until the 1-minute bucket refills while terminal pairing links on `/oauth/pair` stay unaffected.
3. **Self-service issuance via `createStorePairingIssuer` and plain-language messages.** When `TAPESTRY_MCP_WEB_PAIRING=on`:
   - The unpaired page on `/oauth/authorize` links to `/oauth/pair/start`, and pairing error pages and JSON errors point to `/oauth/pair/start` or `/oauth/owner` rather than naming a terminal or command. With `TAPESTRY_MCP_WEB_PAIRING=off`, pairing messages stay unchanged.
   - `GET /oauth/pair/start` serves a non-cacheable, non-frameable (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) plain-language page with a short-lived pending challenge and a per-request `SameSite=Strict` CSRF cookie.
   - `POST /oauth/pair/start` verifies exact same-origin `Origin`, matching CSRF cookie and body, and an allowed owner's single-use confirmation (`kind: 27235`, accepted within ±60 seconds), then issues a one-time pairing link and separate 8-character code via `createStorePairingIssuer`.

## What this setting gives up and with what result

With the terminal route (`tapestry-mcp pair`), issuing a pairing link requires access to the machine running the bridge. Turning `TAPESTRY_MCP_WEB_PAIRING=on` gives up that host-machine requirement, with the following consequences:

- With the setting on, the owner's approvals are the only protection for the brain, because no step requires the machine the server runs on.
- Whoever holds those approvals can read the whole brain, and add to it if writing is on, for as long as an approval can be renewed (up to 90 days by default).
- A browser approval extension may grant an approval without asking the person, if the person previously set it to always allow.
- The pairing link and the 8-character pairing code arrive together from `/oauth/pair/start`, so the code is not a second independent proof here.
- The 1.5-second wait on the button, the headers against framing (`X-Frame-Options: DENY`, `frame-ancestors 'none'`), and the two prompts are not protections against losing the host-machine requirement.
- Approvals are accepted for 60 seconds (`±60 s`), not 120 seconds.
- A pairing link created in one browser can be finished in another browser, and when more than one account is listed in `TAPESTRY_MCP_ALLOWED_PUBKEYS`, one allowed account can create the link and another allowed account can redeem it.
- Refusal of a stranger's sign-in completed in the owner's browser is enforced by the assistant, not by this server, so an operator should list only the callback addresses of assistants where that refusal has been verified.
- **Keep `TAPESTRY_MCP_WEB_PAIRING` off on a hosted brain until starting a pairing has a proof tied to the real site.**

**Named stopgap and replacement:** Using the browser extension confirmation on `/oauth/pair/start` (and the matching owner-page confirmation in ADR `0010`) is a named stopgap. Replacing that proof with a check tied to the real site is held pending a separate decision; the start-page check and the owner-page check (`clients/mcp/src/oauth/owner-auth.js`) are isolated so both can be replaced without changing `/oauth/authorize`, `/oauth/token`, or `/mcp`.

## Consequences

- **Positive:** When opted in alongside `TAPESTRY_MCP_OWNER_PAGE=on`, hosted deployments without terminal access can pair browsers and remove them through plain-language web routes without changing Tapestry's instance login, while start-page traffic stays isolated from terminal pairing links.
- **Negative / trade-off:** Turning `TAPESTRY_MCP_WEB_PAIRING=on` gives up the host-machine requirement and relies solely on owner approvals until starting a pairing is bound to a proof tied to the real site.
- **Reversibility:** Keeping or returning `TAPESTRY_MCP_WEB_PAIRING=off` (the default) immediately removes `/oauth/pair/start` (`404`) and restores terminal-only pairing prompts without altering stored paired browsers or grants.
