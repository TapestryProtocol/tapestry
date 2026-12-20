# The MCP server: `tapestry-mcp` over a Tapestry instance's operations

`tapestry-mcp` is a thin Model Context Protocol (MCP) client over a Tapestry instance's `/api/tapestry/` operations
API, beside the external CLI (`clients/cli`). It reuses the CLI's library for identity, sign-in, session storage,
operations listing and calls, and turns each offered operation from `GET /api/tapestry/operations` into an MCP tool at
run time. It defines no operations of its own.

- **Design:** ADR [`mcp-server/0001`](../../engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md)
  and ADR [`graph-operations-foundation/0006`](../../engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md).
- **Story:** [`mcp-server` #1](../../engineering-team/stories/mcp-server/1-mcp-server-reads.md).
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
| `TAPESTRY_MCP_WRITES` | Write phase: `off` (default, reads only), `phase-1`, or `phase-2`. Any other value exits at startup |
| `TAPESTRY_MCP_DEFAULTS` | Generic MCP read defaults (`view=lean` and page `limit=25`): `on` (default, or unset) or `off` to keep each instance's declared defaults. Any other value exits at startup |

## Write phases (`TAPESTRY_MCP_WRITES`)

Writes are off by default. Set `TAPESTRY_MCP_WRITES` to enable a named phase (ADR [`mcp-server/0002`](../../engineering-team/decisions/mcp-server/0002-gated-write-phases.md)):

| Value | Offered write operations |
|---|---|
| `off` (default, or unset) | None (reads only) |
| `phase-1` | `graph create-element`, `graph add-relationship` |
| `phase-2` | Phase 1 plus `graph update-node`, `graph add-to-concept`, `graph add-property`, `graph update-property` |

If an enabled write is absent from the instance's operations list, it is omitted and logged once to stderr. Any call to a tool not offered under the active phase is refused as an MCP error before reaching the instance.

## Tool names, answers and instructions

- **Names:** `<group>_<operation>` with characters outside `[A-Za-z0-9_]` normalized to `_` (for example,
  `graph list-concepts` becomes `graph_list_concepts`, `graph walk` becomes `graph_walk`).
- **Answers:** Successful calls return the instance's JSON answer unchanged as compact JSON text. Paged reads return one page and
  its `cursor` without auto-following. Refusals return an MCP tool error (`isError: true`) naming the refusal's `code`.
- **Defaults:** Derived generically from each read operation's declared inputs in `clients/mcp/src/mapping.js` (unless
  disabled with `TAPESTRY_MCP_DEFAULTS=off`): when a read offers `view` with `lean`, `tapestry-mcp` asks for `view: "lean"`
  unless the caller passes `view: "full"`; when a paged read (`cursor` or `offset`) declares an integer `limit` default above
  `25`, `tapestry-mcp` defaults `limit` to `25` unless the caller passes one.
- **Instructions:** Sent at MCP initialization and generated at start from `clients/cli/skill/SKILL.md`: its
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
node test/external-cli.test.js
```
