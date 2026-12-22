# Story 9: Pairing a browser from a web page on a hosted brain

- **Epic:** `engineering-team/epics/mcp-server.md`
- **ADR:** `engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md` (Proposed)
- **Test plan:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.test-plan.md`

## Problem

Browser pairing (`ADR 0006`) requires running `tapestry-mcp pair` in a terminal on the host that runs the MCP server. An owner using a hosted brain has no terminal on that host and cannot pair a browser without a web route.

## Acceptance criteria

- **AC1 (Off by default):** `TAPESTRY_MCP_WEB_PAIRING` defaults to `off`. When off, `GET /oauth/pair/start` and `POST /oauth/pair/start` return `404`, and the unpaired page on `/oauth/authorize` continues to show `tapestry-mcp pair`. Invalid values stop startup with exit code `2` naming `TAPESTRY_MCP_WEB_PAIRING`.
- **AC2 (Plain language & no terminal prompt when on):** With `TAPESTRY_MCP_WEB_PAIRING=on`, the "This browser is not paired" page links to `/oauth/pair/start` and does not send the person to a terminal (`tapestry-mcp pair` absent). Both the unpaired page and `/oauth/pair/start` avoid technical jargon (`nostr`, `key`, `sign`, `grant`, `scope`, `concept`) in visible text.
- **AC3 (End-to-end web pairing, terminal stays working):** With `TAPESTRY_MCP_WEB_PAIRING=on`, an owner can pair a browser entirely from `/oauth/pair/start` -> `/oauth/pair` (using `createStorePairingIssuer`) with zero terminal commands and then authorize an assistant. Terminal `tapestry-mcp pair` continues working alongside it.
- **AC4 (Attacker & stranger refusals):** A stranger's approval on `POST /oauth/pair/start` is refused (`403`) without issuing a link. A stranger holding a pairing link cannot pair with a wrong code, a used link, an expired link, or their own approval.
- **AC5 (Two-account regression test):** An automated regression test proves a stranger cannot open `/oauth/authorize` in an unpaired browser (`403`), and that an authorization code issued in an owner's paired browser cannot be redeemed by another client, another redirect URI, or a wrong PKCE verifier, and replaying the code revokes the grant. The live external assistant cross-account callback check is documented in the manual runbook.
