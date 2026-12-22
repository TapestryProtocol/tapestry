# Test plan: Story 9 — Pairing a browser from a web page

- **Suite:** `test/mcp-server-http.test.js`
- **Story:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.md`
- **ADR:** `engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md`

## Automated cases

| Case | Verifies |
|---|---|
| `A4` (`TAPESTRY_MCP_WEB_PAIRING`, `TAPESTRY_MCP_OWNER_PAGE`) | Invalid values stop startup with exit `2` naming the setting; `TAPESTRY_MCP_WEB_PAIRING=on` without `TAPESTRY_MCP_OWNER_PAGE=on` stops startup with exit `2`. |
| `WP1` | Default (`off`): `GET` and `POST /oauth/pair/start` return `404`; unpaired page mentions `tapestry-mcp pair`; terminal pairing still works. |
| `WP2` | `TAPESTRY_MCP_WEB_PAIRING=on` + `TAPESTRY_MCP_OWNER_PAGE=on`: scans every pairing and owner page and error message (HTML and JSON) for plain language (`nostr`, `key`, `sign`, `grant`, `scope`, `concept`, `NIP-98`, `pubkey`) and zero terminal prompts. |
| `WP3` | Owner completes browser pairing from `GET/POST /oauth/pair/start` -> `GET/POST /oauth/pair` with zero terminal commands, then completes OAuth authorize + `/mcp` read; terminal `tapestry-mcp pair` also still works. |
| `WP4` | Stranger approval on `POST /oauth/pair/start` returns `403` with no link issued; stranger with a leaked link is refused on wrong code, used link, expired link, and stranger approval. |
| `WP5` | Two-account regression test: stranger's authorize in an unpaired browser is refused `403`; an authorization code from an owner's paired browser is bound to its client, redirect URI, and PKCE challenge, cannot be redeemed by another client, a mismatched redirect URI, or a wrong verifier, and replay revokes the grant. |
| `OP1`–`OP2`, `WP6`–`WP8` | Owner management page (`/oauth/owner*` default 404, unpaired viewing of browsers/approvals/writes including `unknown`, immediate revocation, stranger refusal, per-item binding, single-use replay refusal), start-page flood and rate-limit isolation from terminal pairing, public `https://` `Origin` checks on all four mutating routes, and web-pairing vs terminal-pairing error messages. |

## Verification command

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js && bash scripts/harness-lint.sh
```
