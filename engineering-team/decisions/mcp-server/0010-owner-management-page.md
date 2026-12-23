# ADR 0010: Owner management page for viewing and ending access (off by default)

- **Status:** Proposed — merging the pull request that holds this record does not accept it. Maintainers accept a decision record in a separate change.
- **Date:** 2026-12-22
- **Builds on:** `engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md`, `engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md`, `engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md`

## Context

CLI commands (`tapestry-mcp pair list`, `tapestry-mcp pair revoke`, `tapestry-mcp grants list`, `tapestry-mcp grants revoke`, `tapestry-mcp writes list`) let an operator with shell access inspect paired browsers, active assistant approvals, and the HTTP write record, and end access immediately. On a hosted brain, the owner has no terminal on the host running `clients/mcp` and needs a web route to inspect and end access — including after losing their only paired browser.

## Decision

Add an opt-in owner management page inside `clients/mcp`, controlled by `TAPESTRY_MCP_OWNER_PAGE=off|on` (default `off`).

1. **Off by default; required when web pairing is on.** When `TAPESTRY_MCP_OWNER_PAGE` is unset or `off`, `/oauth/owner` and its POST routes do not exist (`404`). Any invalid value stops startup with exit code `2` naming `TAPESTRY_MCP_OWNER_PAGE`. `TAPESTRY_MCP_WEB_PAIRING=on` requires `TAPESTRY_MCP_OWNER_PAGE=on` so hosted web pairing never ships without a way to view and remove paired browsers.
2. **Read-and-end only.** The page exposes four routes:
   - `GET /oauth/owner` — renders a non-cacheable, non-frameable (`X-Frame-Options: DENY`, `frame-ancestors 'none'`) plain-language page with a single-use view challenge and a `SameSite=Strict` CSRF cookie (`__Host-` + `Secure` + `Path=/` on `https://`). Contains zero private data before owner confirmation.
   - `POST /oauth/owner/view` — verifies exact `Origin === issuer`, matching CSRF cookie and body, and an allowed owner confirmation; consumes the single-use view challenge and returns paired browsers (including paired and last-used times), assistant approvals, and the write record (including entries with `outcome: "unknown"` and any skipped damaged line counts) via the shared `ownerView` interface (`clients/mcp/src/oauth/owner-view.js`), minting a single-use per-item confirmation challenge for each active browser and each active approval.
   - `POST /oauth/owner/revoke-browser` and `POST /oauth/owner/revoke-grant` — verify exact `Origin === issuer`, matching `SameSite=Strict` CSRF cookie and body, exact `target_id` binding to that one item, and a single-use owner confirmation carrying plain words naming that item; consume the challenge and immediately revoke the paired browser (and all grants it approved) or end the approval via `ownerView`.
   - The page never starts a pairing, creates an approval, or widens an approval.
3. **Usable from an unpaired browser.** `/oauth/owner` does not require a paired browser cookie, so an owner who lost their only paired browser can still view access, review recent writes, and remove the lost browser or end approvals.
4. **Isolated authentication seam (named stopgap).** Owner confirmation checking lives in its own module (`clients/mcp/src/oauth/owner-auth.js`, `OWNER_AUTH_METHODS = ['verifyOwnerAction']`), separate from routing, view rendering, and revocation. Today it uses the same NIP-98 (`kind: 27235`, `±60 s`) confirmation against `TAPESTRY_MCP_ALLOWED_PUBKEYS` that sign-in uses. This is a named stopgap, to be replaced alone by the same proof chosen for starting a pairing once decided.
5. **No instance changes and isolated limits.** The page lives strictly inside `clients/mcp` (requiring zero changes to the Tapestry instance or its login), uses its own bounded pending-view table (32 global places, 4 per caller) and dedicated `owner` rate-limit route, and follows the plain-language word rule across all visible HTML and JSON errors.

## Consequences

- **Positive:** Hosted owners can view paired browsers, active approvals, and the write record (including `outcome: "unknown"` entries) and immediately revoke access from any browser, sharing the exact `ownerView` contract used by CLI commands.
- **Negative / trade-off:** Relies on the NIP-98 owner-confirmation stopgap in `owner-auth.js` until replaced with the chosen proof.
- **Reversibility:** Keeping or returning `TAPESTRY_MCP_OWNER_PAGE=off` (the default) removes `/oauth/owner*` (`404`) immediately without altering stored state.
