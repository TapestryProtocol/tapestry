# Test plan: Story 9 — Pairing a browser from a web page

- **Suite:** `test/mcp-server-http.test.js`
- **Story:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.md`
- **ADR:** `engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md`

## Automated cases

| Case | Verifies |
|---|---|
| `A4` (`TAPESTRY_MCP_WEB_PAIRING`) | Invalid `TAPESTRY_MCP_WEB_PAIRING` values stop startup with exit `2` naming the setting. |
| `WP1` | Default (`off`): `GET` and `POST /oauth/pair/start` return `404`; unpaired page mentions `tapestry-mcp pair`; terminal pairing still works. |
| `WP2` | `TAPESTRY_MCP_WEB_PAIRING=on`: unpaired page links to `/oauth/pair/start` with no `tapestry-mcp pair` / terminal text; visible text on both pages passes the plain-language jargon scan (`nostr`, `key`, `sign`, `grant`, `scope`, `concept`). |
| `WP3` | Owner completes browser pairing from `GET/POST /oauth/pair/start` -> `GET/POST /oauth/pair` with zero terminal commands, then completes OAuth authorize + `/mcp` read; terminal `tapestry-mcp pair` also still works. |
| `WP4` | Stranger approval on `POST /oauth/pair/start` returns `403` with no link issued; stranger with a leaked link is refused on wrong code, used link, expired link, and stranger approval. |
| `WP5` | Two-account regression test: stranger's authorize in an unpaired browser is refused `403`; an authorization code from an owner's paired browser is bound to its client, redirect URI, and PKCE challenge, cannot be redeemed by another client or wrong verifier, and replay revokes the grant. |

## Verification command

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js && bash scripts/harness-lint.sh
```
