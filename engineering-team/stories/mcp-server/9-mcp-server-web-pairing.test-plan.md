# Test plan: Story 9 — Pairing a browser from a web page

- **Suite:** `test/mcp-server-http.test.js`
- **Story:** `engineering-team/stories/mcp-server/9-mcp-server-web-pairing.md`
- **ADR:** `engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md`

## Automated cases

| Case | Verifies |
|---|---|
| `A4` (`TAPESTRY_MCP_WEB_PAIRING`, `TAPESTRY_MCP_OWNER_PAGE`) | Invalid values stop startup with exit `2` naming the setting; `TAPESTRY_MCP_WEB_PAIRING=on` without `TAPESTRY_MCP_OWNER_PAGE=on` stops startup with exit `2`. |
| `WP1` | Default (`off`): `GET` and `POST /oauth/pair/start` return `404`; unpaired page mentions `tapestry-mcp pair`; terminal pairing still works. |
| `WP2` | `TAPESTRY_MCP_WEB_PAIRING=on` + `TAPESTRY_MCP_OWNER_PAGE=on`: scans every pairing and owner page, confirmation prompt (including browser-removal and end-access prompts), inline script message, `429`/`503` too-many page, error response (HTML and JSON), and rendered filled owner-page rows for plain language (no jargon, no terminal prompts, and no raw internal write levels, operation names, error codes, or ISO timestamps). |
| `WP3` | Owner completes browser pairing from `GET/POST /oauth/pair/start` -> `GET/POST /oauth/pair` with zero terminal commands, then completes OAuth authorize + `/mcp` read; terminal `tapestry-mcp pair` also still works. |
| `WP4` | Stranger approval on `POST /oauth/pair/start` returns `403` with no link issued; stranger with a leaked link is refused on wrong code, used link, expired link, and stranger approval. |
| `WP5` | Two-account regression test: stranger's authorize in an unpaired browser is refused `403`; an authorization code from an owner's paired browser is bound to its client, redirect URI, and PKCE challenge, cannot be redeemed by another client, a mismatched redirect URI, or a wrong verifier, and replay revokes the grant. |
| `OP1`–`OP2` | Owner management page defaults off (`404`); when on, an unpaired owner lists paired browsers, approvals, and write record (including `unknown`), sees before pressing remove and in confirmation words that removing a browser ends its approved access, removes/ends immediately, refuses strangers, binds each removal approval to one item, and refuses replay. |
| `OP3` | Owner page enforces every `owner-auth.js` verification check (signature, URL, method, body hash, words shown on page, 60-second window, challenge, event kind) across view, remove-browser, and end-access with exact refusal reasons, plus CSRF cookie checks on view and removal, separation between browser removal and access removal, and stateless `view_token` integrity. |
| `OP4` | Other callers loading `/oauth/owner` (with a proxy named and without a proxy named) cannot keep the owner off the page or disrupt terminal pairing links, while spent-view and pending-action memory bounds and concurrent single-use replay protection hold. |
| `OP5` | Unreadable write activity record still lets the owner view paired browsers and approvals and end access (showing a plain notice with no path or system error); unnamed browsers display cleaned browser types and approval rows show the same short access id used in confirmation prompts; an asynchronous stand-in owner verifier with its own browser script works in both halves without modifying `owner-page.js`. |
| `WP6`–`WP8` | Start-page isolation under many requests and rate-limit isolation from terminal pairing, public `https://` `Origin` checks on all four mutating routes, web-pairing next-step messages and clickable links (with terminal messages unchanged when `off`), and `/oauth/owner` discoverability links when `ownerPage=on` (omitted when `off`). |

## Verification command

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js && node test/mcp-server-http.test.js && node test/external-cli.test.js && bash scripts/harness-lint.sh
```
