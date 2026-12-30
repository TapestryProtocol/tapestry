# The MCP server: `tapestry-mcp` over a Tapestry instance's operations

`tapestry-mcp` is a thin Model Context Protocol (MCP) client over a Tapestry instance's `/api/tapestry/` operations
API, beside the external CLI (`clients/cli`). It reuses the CLI's library for identity, sign-in, session storage,
operations listing and calls, and turns each offered operation from `GET /api/tapestry/operations` into an MCP tool at
run time. It defines no operations of its own.

- **Design:** ADRs [`mcp-server/0001`](../../engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md),
  [`mcp-server/0002`](../../engineering-team/decisions/mcp-server/0002-gated-write-phases.md),
  [`mcp-server/0003`](../../engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md),
  [`mcp-server/0006`](../../engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md),
  [`mcp-server/0007`](../../engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md),
  [`mcp-server/0008`](../../engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md),
  [`mcp-server/0009`](../../engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md),
  [`mcp-server/0010`](../../engineering-team/decisions/mcp-server/0010-owner-management-page.md)
  and [`graph-operations-foundation/0006`](../../engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md).
- **Stories:** [`mcp-server` #1](../../engineering-team/stories/mcp-server/1-mcp-server-reads.md),
  [#2](../../engineering-team/stories/mcp-server/2-mcp-server-writes.md),
  [#3](../../engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md),
  [#7](../../engineering-team/stories/mcp-server/7-mcp-server-http-writes-phase-1.md),
  [#8](../../engineering-team/stories/mcp-server/8-mcp-server-http-writes-phase-2-gate.md).
- **Design handoff:** D14 in [`docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md`](../../docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md).

## Install from a checkout

Node 20 or later. Install dependencies for both the shared CLI library and the MCP server:

```sh
cd clients/cli && npm ci --omit=dev
cd ../mcp && npm ci --omit=dev
```

For running the repository's contract test suite locally, install with devDependencies (`npm ci` in `clients/mcp`).

## Configure an MCP client (stdio)

`tapestry-mcp` speaks MCP over stdio. Configure your MCP host to spawn `node` with the path to
`clients/mcp/bin/tapestry-mcp.js` and the same environment variables the `tapestry` CLI uses.

### Generic stdio client entry

```json
{
  "mcpServers": {
    "tapestry": {
      "command": "node",
      "args": ["<path-to-checkout>/clients/mcp/bin/tapestry-mcp.js"],
      "env": {
        "TAPESTRY_INSTANCE": "https://tapestry.example.com",
        "TAPESTRY_HOME": "<path-to-tapestry-home>",
        "TAPESTRY_PROFILE": "agent"
      }
    }
  }
}
```

### Example: Claude Desktop

In Claude Desktop's `claude_desktop_config.json`, add a `tapestry` entry under `mcpServers` using the same structure
above, pointing `TAPESTRY_INSTANCE` at your Tapestry instance and `TAPESTRY_PROFILE` (or `TAPESTRY_KEY_FILE`) at an
agent key the instance's owner has made an admin.

## Configuration

`tapestry-mcp` shares its configuration with `clients/cli` so one setup serves both clients:

| Variable | Purpose |
|---|---|
| `TAPESTRY_INSTANCE` | Origin URL of the Tapestry instance (`https://…`, or `http://` on loopback only); falls back to `config.json` from `tapestry use <url>` |
| `TAPESTRY_HOME` | Directory holding `config.json`, `sessions.json` and generated keys (default `~/.config/tapestry`) |
| `TAPESTRY_PROFILE` | Named profile from `config.json` (exclusive with explicit key sources) |
| `TAPESTRY_KEY_FILE` | Path to a `chmod 600` file holding the agent's `nsec` or 64-char hex key |
| `TAPESTRY_SECRET_KEY` | Agent secret key in the environment (`nsec` or hex) |
| `TAPESTRY_SIGNER` + `TAPESTRY_PUBKEY` | External signer command receiving the unsigned sign-in event on stdin, plus its public key |
| `TAPESTRY_TIMEOUT` | Request timeout in seconds (default `300`) |
| `TAPESTRY_MCP_WRITES` | Write phase: `off` (default, reads only), `phase-1`, or `phase-2`. Any other value exits at startup. Over HTTP, `off` is the default, `phase-1` is opt-in (requiring explicit per-grant approval on the consent screen), and `phase-2` requires `TAPESTRY_MCP_HTTP_PHASE_2=on` as well (exits at startup otherwise) |
| `TAPESTRY_MCP_HTTP_PHASE_2` | Dedicated off-by-default gate for HTTP `phase-2` writes: `off` (default, or unset) or `on` (requires `TAPESTRY_MCP_WRITES=phase-2`; Proposed ADR `mcp-server/0008`) |
| `TAPESTRY_MCP_WRITE_RATE_LIMIT` | Per-grant writes allowed in any 60-second sliding window in HTTP mode (default `30`, whole number ≥ 1) |
| `TAPESTRY_MCP_WRITE_AUDIT_LOG` | Path to the `0600` append-only HTTP write audit JSONL file (default `<TAPESTRY_MCP_OAUTH_STORE>.writes.jsonl`) |
| `TAPESTRY_MCP_DEFAULTS` | Generic MCP read defaults (`view=lean` and page `limit=25`): `on` (default, or unset) or `off` to keep each instance's declared defaults. Any other value exits at startup |
| `TAPESTRY_MCP_TRANSPORT` | Transport: `stdio` (default) or `http` (or pass `--http`) |
| `TAPESTRY_MCP_HOST` | HTTP listen host (default `127.0.0.1`) |
| `TAPESTRY_MCP_PORT` | HTTP listen port (default `8787`; `0` for an ephemeral port) |
| `TAPESTRY_MCP_PUBLIC_URL` | Public origin (`https://…`, or `http://` on loopback) used as OAuth `issuer` and `<origin>/mcp` `resource`; required when binding non-loopback |
| `TAPESTRY_MCP_ALLOWED_PUBKEYS` | Comma-separated hex pubkeys or `npub` values allowed to approve NIP-07 consent in HTTP mode; defaults to the instance owner when signed in as owner, required when signed in as admin |
| `TAPESTRY_MCP_OAUTH_STORE` | Path to the `0600` hash-only OAuth state file (default `<TAPESTRY_HOME>/mcp-oauth.json`) |
| `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS` | Comma-separated exact redirect URIs clients may use; required in HTTP mode on a public URL that is not loopback. `http://127.0.0.1:*/path` admits that loopback path on any port |
| `TAPESTRY_MCP_RATE_LIMITS` | Per-caller requests per minute per OAuth route (default `pair=20,pair_start=20,owner=30,register=10,authorize=60,consent=30,token=60,revoke=60`); verified owner credentials use isolated buckets |
| `TAPESTRY_MCP_OWNER_PAGE` | Opt-in web page (`/oauth/owner`) for viewing paired browsers, assistant approvals, and the write record and ending access without a terminal: `off` (default, or unset) or `on` (Proposed ADR `mcp-server/0010`) |
| `TAPESTRY_MCP_WEB_PAIRING` | Opt-in web pairing start route (`/oauth/pair/start`): `off` (default, or unset) or `on` (requires `TAPESTRY_MCP_OWNER_PAGE=on`; Proposed ADR `mcp-server/0009`). Keep this setting off on a hosted brain until starting a pairing has a proof tied to the real site |
| `TAPESTRY_MCP_TRUSTED_PROXY` | Optional comma-separated IPv4/IPv6 addresses or CIDRs (min `/8` IPv4, `/24` IPv6; combined cap four `/8` or four `/24` blocks; no empty entries) of a trusted reverse proxy or tunnel whose `TAPESTRY_MCP_CLIENT_IP_HEADER` is read; unset by default, requires `TAPESTRY_MCP_CLIENT_IP_HEADER` |
| `TAPESTRY_MCP_CLIENT_IP_HEADER` | Optional proxy-set client IP header (`CF-Connecting-IP`, `True-Client-IP`, `Fly-Client-IP`, `Fastly-Client-IP`, `X-Real-IP`, or `X-Forwarded-For`); unset by default, refused on loopback-only servers. `X-Forwarded-For` (and any non-loopback bind) requires `TAPESTRY_MCP_TRUSTED_PROXY`, and the header is ignored on any connection whose socket address is not in `TAPESTRY_MCP_TRUSTED_PROXY` |
| `TAPESTRY_MCP_MAX_GRANT_AGE_SEC` | Absolute maximum lifetime of a grant across refresh rotations in seconds (default `7776000`, 90 days) |
| `TAPESTRY_MCP_PAIR_LINK_TTL_SEC`, `TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC` | One-time pairing link lifetime (default `300` s, max `3600` s) and paired browser cookie lifetime (default `2592000` s, 30 days) |
| `TAPESTRY_MCP_MAX_CLIENTS`, `TAPESTRY_MCP_MAX_PENDING`, `TAPESTRY_MCP_MAX_GRANTS`, `TAPESTRY_MCP_MAX_PAIRED_BROWSERS` | Caps on registered clients (100), pending sign-ins (100), live grants (50) and paired browsers (20) |

## Streamable HTTP mode with OAuth 2.1 (`--http`)

HTTP mode serves remote MCP clients over Streamable HTTP (ADRs [`mcp-server/0003`](../../engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md) and [`mcp-server/0006`](../../engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md)). Both ADRs are still proposals with open decisions for the owner, so HTTP mode is not yet meant for the public internet; use it on loopback or for trials.

```sh
TAPESTRY_INSTANCE=https://tapestry.example.com \
TAPESTRY_PROFILE=agent \
TAPESTRY_MCP_PUBLIC_URL=https://mcp.example.com \
TAPESTRY_MCP_ALLOWED_PUBKEYS=npub1... \
TAPESTRY_MCP_ALLOWED_REDIRECT_URIS=https://claude.ai/api/mcp/auth_callback,https://claude.com/api/mcp/auth_callback \
TAPESTRY_MCP_TRUSTED_PROXY=127.0.0.1,::1 \
TAPESTRY_MCP_CLIENT_IP_HEADER=CF-Connecting-IP \
  node clients/mcp/bin/tapestry-mcp.js --http --host 127.0.0.1 --port 8787
```

The two redirect URIs in the example are the OAuth callbacks Claude's connectors use, as listed in Anthropic's connector authentication guide (claude.com/docs/connectors/building/authentication). Claude Code signs in through a loopback redirect on a port it picks, which needs an entry such as `http://127.0.0.1:*/callback`; whether to admit that is one of the owner's open decisions, and the server admits it only when it is listed.

**Tunnels:** A tunnel that rewrites `Host` to loopback (such as `cloudflared` `httpHostHeader` or `ngrok --host-header=rewrite`) is unsupported and refused (`403`): a loopback-only server refuses proxy/tunnel forwarding headers and non-loopback `Origin`/`Referer`. Behind a tunnel, pass the public `Host` through, bind `--host 127.0.0.1`, and set `TAPESTRY_MCP_PUBLIC_URL` and `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS`. Set `TAPESTRY_MCP_TRUSTED_PROXY` (for example `127.0.0.1,::1` for a local tunnel) and `TAPESTRY_MCP_CLIENT_IP_HEADER` to the exact header your proxy or tunnel overwrites (for example `CF-Connecting-IP` behind Cloudflare Tunnel, or `X-Forwarded-For` behind a proxy that replaces `X-Forwarded-For`). The server reads that header only on connections from a named trusted proxy, ignores all other forwarded headers, and never trusts any header by default; `X-Forwarded-For` without `TAPESTRY_MCP_TRUSTED_PROXY` and `Forwarded` are refused at startup. Without proxy IP configuration behind a tunnel, all unauthenticated `/oauth/register` callers share the proxy's loopback socket bucket (so a flood can delay new dynamic registrations while it runs; existing grants, `/mcp`, refresh, live pairing links, paired approvals, and CIMD sign-ins stay unaffected).

- **MCP endpoint:** `/mcp` (Streamable HTTP). Requests without a valid Bearer token receive `401` with `WWW-Authenticate: Bearer … resource_metadata="…"`. A browser request from another origin is refused with `403`.
- **Writes over HTTP (`TAPESTRY_MCP_WRITES=phase-1`):** Off by default (`off`). When opted in to `phase-1` over HTTP (Proposed ADR `mcp-server/0007`), the server verifies at startup — and again fresh before every remote HTTP write — that its Tapestry key is an admin held by protected-concept checks (refusing owner, local, plain member, unknown, or unreachable callers without stopping the server or reads), advertises `mcp:write:phase-1`, and shows a separate, unchecked-by-default opt-in on the consent screen. Only grants explicitly approved for adding may call `graph_create_element` (with `tolerate` and `ruling` refused), `graph_add_relationship` (`ruling` refused), and `graph_create_concept` (`ruling` refused); reading grants and pre-existing grants stay strictly read-only, refresh never widens a grant, excess writes are capped per grant by an exact 60-second sliding window (`TAPESTRY_MCP_WRITE_RATE_LIMIT`, default `30`), and every sent write is recorded ahead of the call in `<store>.writes.jsonl` (distinguishing `not-sent` when the write never left, `refused` when an answer turned it away, and `outcome-unknown` when a connection drops, times out, a gateway answers, or the server stops before an answer arrives) with its grant, assistant, timestamp, and instance `changeId`. `TAPESTRY_MCP_WRITES=phase-2` is refused over HTTP unless `TAPESTRY_MCP_HTTP_PHASE_2=on`. Every remote client acts as the server's one instance key; ADR `mcp-server/0004` proposes an instance-side read-only role.
- **Discovery:** `/.well-known/oauth-protected-resource/mcp` (RFC 9728) and `/.well-known/oauth-authorization-server` (RFC 8414), advertising `S256` PKCE, Client ID Metadata Documents, dynamic registration (`/oauth/register`), RFC 7009 token revocation (`/oauth/revoke`), RFC 9207 `iss`, and `offline_access` for rotating refresh tokens.
- **Redirects:** a client may only use a redirect URI in `TAPESTRY_MCP_ALLOWED_REDIRECT_URIS`. Errors at `/oauth/authorize` are shown as a page and never redirected.
- **Browser pairing & consent:** Only a browser paired by the server owner via a one-time link plus a separate pairing code (`tapestry-mcp pair`) and signed once with an allowed owner NIP-07 key may view or submit `/oauth/authorize` (ADR `mcp-server/0006`). Browser pairing is what closes the server-side approval relay for any caller without a paired browser: signature binding and the redirect allowlist alone do not prevent a caller from fetching `/oauth/authorize` server-side and receiving the code in the response. Opening a pairing link (`GET /oauth/pair`) never pairs and never spends the link; only typing the printed pairing code (which never appears in the URL) and pressing **Pair this browser** to sign with the owner's Nostr extension (`POST /oauth/pair`) completes pairing. Because `tapestry-mcp pair` prints the code on the line below the link, **never paste, screenshot, or share the whole `tapestry-mcp pair` output**. A wrong pairing code fails without spending the link, with a per-caller attempt limit that a link holder without the owner's key cannot advance. On `https://`, the pairing cookie (`SameSite=Lax`) and both per-request CSRF cookies (`SameSite=Strict`) use the `__Host-` prefix with `Path=/`, `HttpOnly`, and `Secure`. `GET /oauth/authorize` refuses prefetch requests (`400`), shows what is granted (the graph, read only, and how many tools), marks the client's name as not verified, shows the whole redirect URI, and warns to approve only a sign-in you started yourself just now, with a `1.5 s` visible/focused delay before the approve button becomes active. **Never configure your NIP-07 extension to auto-approve kind `27235` events for this server's origin.** Only keys listed in `TAPESTRY_MCP_ALLOWED_PUBKEYS` (or the instance owner when running with the owner key) are admitted. Note: a stranger-started sign-in finished in the owner's paired browser has not yet been tested against `claude.ai` (see ADR `mcp-server/0006` "Open risks and untested areas").
- **Tokens & isolation:** Short-lived access tokens bound to `<publicOrigin>/mcp`, rotating refresh tokens with reuse-triggered grant revocation, an absolute maximum grant age (90 days by default), and hash-only atomic `0600` storage (single-process only; damaged store files refuse to start without overwriting). Client Bearer tokens are never sent to the Tapestry instance; upstream calls always sign in with the server's own agent key via `clients/cli`.
- **Limits:** OAuth routes use bounded per-caller token buckets (`429` with `Retry-After`) with IPv6 `/64` grouping (`/48` on `/oauth/register`), highest-remaining-tokens/LRU eviction plus a bounded two-generation rotating Bloom filter (12,000-write epoch cap, up to ~2.75% false-positive one-refill-interval delay for newcomers while full) to raise the bar against decoy-churn bucket resets (no shared overflow bucket), and isolated owner lanes for paired browsers (authorize/consent), live refresh grants, live authorization codes, and per-`(peer, link)` GET/POST pairing buckets (with a per-link cap of `10` pending pairing challenges and fair per-peer eviction so a leaked-link holder cannot fill the global pending-pair table). Existing grants, `/mcp`, refresh, paired approvals, and CIMD sign-ins stay unaffected during unauthenticated floods; behind a tunnel, configure `TAPESTRY_MCP_CLIENT_IP_HEADER` so unauthenticated `/oauth/register` callers do not share one proxy bucket. POST bodies are capped (16 KiB on OAuth routes, 1 MiB on `/mcp`; a body declared over 1 MiB is read to its end, for at most 10 s or 8 MiB, and thrown away before its `413`, so the answer is not lost to a connection reset), `/oauth/token` checks the authorization code before resolving `client_id`, and CIMD fetches have a single 5 s wall-clock deadline covering DNS and HTTPS, negative caching, and IPv4/IPv6 SSRF blocking (all runtime URL fetches run in the owner concurrency pool because authorize requires a paired browser and token requires a live matching code). Unused dynamic client registrations expire after 10 minutes; clients awaiting consent, holding a live code, or already used are protected from eviction at the cap, while unprotected unused entries evict oldest-first from the heaviest registrant key tag (stored as an HMAC keyed with an ephemeral per-process secret never written to disk, so neither plaintext IPs nor reversible IP hashes appear on disk). If all slots are held by protected/active clients, new registrations get `503`; a distributed burst before `GET /oauth/authorize` opens can still evict an unprotected registration (ADR `mcp-server/0006`).

### Pairing a browser

Before signing in from a browser, pair that browser once on the machine running the server (with the same `TAPESTRY_HOME` or `TAPESTRY_MCP_OAUTH_STORE`):

```sh
node clients/mcp/bin/tapestry-mcp.js pair [--label "My Browser"] [--ttl 300]  # prints a one-time link and pairing code (default 5 min, max 1 h)
node clients/mcp/bin/tapestry-mcp.js pair list                                # add --json for JSON (includes pubkey and user_agent)
node clients/mcp/bin/tapestry-mcp.js pair revoke <browser-id>                 # revokes the browser AND any grants it approved
```

Open the printed one-time link in the owner's browser, enter the pairing code printed beside it (never in the URL), press **Pair this browser**, and sign once with your NIP-07 extension. Treat the whole command output as sensitive — never paste, screenshot, or share both the URL and the pairing code together. `GET` never pairs and never spends the link. A running server honours newly issued links and browser revocations immediately, with no restart, and revoking a browser also revokes every grant and unexchanged code it approved. On plain-HTTP loopback (`http://127.0.0.1:<port>`), cookies are host-scoped rather than port-scoped (RFC 6265 §8.5), so other services on `127.0.0.1` receive `tapestry_mcp_pair` (approval still requires an owner NIP-07 signature); `https://` deployments use `__Host-` with `Secure` and are not affected.

For hosted deployments without terminal access, `TAPESTRY_MCP_OWNER_PAGE=on` (default `off`, Proposed ADR [`mcp-server/0010`](../../engineering-team/decisions/mcp-server/0010-owner-management-page.md)) adds `/oauth/owner` so an owner (even from an unpaired browser) can view paired browsers, active approvals, and recent write activity and end access immediately. With `TAPESTRY_MCP_OWNER_PAGE=on` and a non-loopback public URL (via `TAPESTRY_MCP_PUBLIC_URL` or `--public-url`), the server refuses to start unless `TAPESTRY_MCP_TRUSTED_PROXY` and `TAPESTRY_MCP_CLIENT_IP_HEADER` are set (on a local loopback address, it starts with a warning). `TAPESTRY_MCP_WEB_PAIRING=on` (default `off`, requires `TAPESTRY_MCP_OWNER_PAGE=on`, Proposed ADR [`mcp-server/0009`](../../engineering-team/decisions/mcp-server/0009-web-pairing-for-hosted-brains.md)) adds `/oauth/pair/start` so an owner can create a one-time pairing link and 8-character code without shell access while keeping terminal `tapestry-mcp pair` working alongside it; when `off`, `/oauth/pair/start` returns `404`.

### Grants

Each approval is a grant. List them, and revoke one, with the same `TAPESTRY_HOME` (or `TAPESTRY_MCP_OAUTH_STORE`) the server uses:

```sh
node clients/mcp/bin/tapestry-mcp.js grants list          # add --json for JSON
node clients/mcp/bin/tapestry-mcp.js grants revoke <grant-id>
```

A running server honours a revocation before its next request, with no restart: that grant's access and refresh tokens stop working for both reads and writes.

### Write audit log

Every remote HTTP write is recorded in `<store>.writes.jsonl` (`0600`, or `TAPESTRY_MCP_WRITE_AUDIT_LOG`) with its grant id, client id and name, timestamp, operation, outcome, and the instance's `changeId` (linking to `graph history`). Inspect it without starting a server:

```sh
node clients/mcp/bin/tapestry-mcp.js writes list [--json] [--grant <grant-id>] [--limit <n>]
```

## Write phases (`TAPESTRY_MCP_WRITES`)

Writes are off by default. Set `TAPESTRY_MCP_WRITES` to enable a named phase (ADRs [`mcp-server/0002`](../../engineering-team/decisions/mcp-server/0002-gated-write-phases.md) and [`mcp-server/0007`](../../engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md)):

| Value | Offered write operations |
|---|---|
| `off` (default, or unset) | None (reads only) |
| `phase-1` (stdio) | `graph create-element`, `graph add-relationship`, `graph create-concept`, `graph create-set` |
| `phase-1` (HTTP) | `graph create-element` (without `tolerate` or `ruling`, outside firmware-made sets), `graph add-relationship` (without `ruling`), `graph create-concept` (without `ruling`); every input's JSON type is checked against the operation's declaration before the firmware guard runs, the installed-firmware record and firmware-made sets stay locked, and HTTP writes pause while a firmware install is running (requires separate per-grant approval) |
| `phase-2` (stdio) | Stdio phase 1 plus `graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property` |
| `phase-2` (HTTP, requires `TAPESTRY_MCP_HTTP_PHASE_2=on`) | HTTP phase 1 plus `graph update-node` (without `acceptBreaking`, `tolerate`, or `ruling`), `graph add-to-concept` (without `tolerate` or `ruling`), `graph add-property` (without `ruling`), `graph update-property` (without `ruling`); every input's JSON type is checked against the operation's declaration before the firmware guard runs, firmware's own core, firmware-made sets, and the installed-firmware record stay locked over HTTP regardless of instance firmware safety, and HTTP writes pause while a firmware install is running (requires separate per-grant approval) |

If an enabled write is absent from the instance's operations list, it is omitted and logged once to stderr. Any call to a tool not offered under the active phase is refused as an MCP error before reaching the instance.

## Tool names, answers and instructions

- **Names:** `<group>_<operation>` with characters outside `[A-Za-z0-9_]` normalized to `_` (for example,
  `graph list-concepts` becomes `graph_list_concepts`, `graph walk` becomes `graph_walk`).
- **Answers:** Successful calls return the instance's JSON answer unchanged as compact JSON text. Paged reads return one page and
  its `cursor` without auto-following. Declared refusals (matching both HTTP status and `code`) return an MCP tool error (`isError: true`)
  naming the refusal's `code`. A read answered `401` or `403` with a JSON object whose `code` is missing, empty or `null`
  (when the operation declares `sign-in-required` or `not-allowed`) returns that `code` with a fixed plain sentence and no upstream body text while logging raw detail to stderr; any other undeclared read error
  (including codeless `404`/`500` and `401`/`403` with an undeclared `code`) returns `failed` with one plain unexpected-answer sentence while logging
  detail to stderr. A read returns `call-failed` with a fixed plain sentence when no answer arrives or the answer can't be read, while logging detail
  to stderr. An answer whose body isn't a JSON object can't be read, whatever its status, `401` and `403` included.
  For writes over either stdio or HTTP, an unanswered write or undeclared response (including codeless `401`/`403`) returns `outcome-unknown` rather than claiming the write failed, while a write that never left returns `not-sent`. When the brain itself answers `outcome-unknown` (HTTP 500), its own sentence is passed on.
  Two undeclared answers to a write are refusals and not `outcome-unknown`: a redirect returns `http-redirect` and a `413` returns `http-413`. Both are turned away before the write is processed, so nothing changed.
- **Defaults:** Derived generically from each read operation's declared inputs in `clients/mcp/src/mapping.js` (unless
  disabled with `TAPESTRY_MCP_DEFAULTS=off`): when a read offers `view` with `lean`, `tapestry-mcp` asks for `view: "lean"`
  unless the caller passes `view: "full"`; when a paged read (`cursor` or `offset`) declares an integer `limit` default above
  `25`, `tapestry-mcp` defaults `limit` to `25` unless the caller passes one. The same defaults apply over stdio and HTTP,
  since both serve tools built from this mapping.
- **Instructions:** Sent at MCP initialization. They open by saying that this is one brain and where it is, when to look in
  it first, that it may hold its own method, and where a write is saved, followed by which writes are on. The brain's address
  is the host of `TAPESTRY_INSTANCE` (or of the CLI's saved instance). When `TAPESTRY_MCP_PUBLIC_URL` is set and is not on
  the server's own machine, the address is left out, since the server may reach the brain by an inside name that no person
  knows.
  The rest is generated at start from `clients/cli/skill/SKILL.md`: its
  `## Answering` section (including that a non-null `cursor` means more pages exist) and its jobs table, with each
  operation named as its tool and the table kept to offered tools. A skill without either section stops the server at start.

## What is never offered and the read-only stopgap

Regardless of configuration, `tapestry-mcp` never offers:

- any `owner-only` operation (by the list's `access` field);
- any `lifecycle` operation;
- delete-like graph writes (`delete-concept`, `delete-node`, `delete-set`, `remove-from-concept`,
  `remove-property`, `remove-relationship`, `unlink-set`, `unenumerate`, `unmark-field`).

**Read-only and phase-gating stopgap:** By default `tapestry-mcp` exposes `read` operations only, and
`TAPESTRY_MCP_WRITES` gates writes on the client side. Because a Tapestry instance currently admits every admin key to
all `owner-and-admins` writes, this client-side filter is a named stopgap (ADR `mcp-server/0001` Decision 4; ADR
`mcp-server/0002`) to be replaced once the instance enforces a read-only role directly.

## Tests

From the repository root:

```sh
(cd clients/mcp && npm ci) && node test/mcp-server.test.js
node test/mcp-server-http.test.js
node test/external-cli.test.js
```
