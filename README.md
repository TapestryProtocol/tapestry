# Tapestry

A local-first knowledge graph for [nostr](https://nostr.com), implementing the **tapestry protocol** for decentralized curation of simple lists (DCoSL) and personalized web of trust metrics using the GrapeRank algorithm.

Tapestry began as a fork of the [Brainstorm](https://github.com/pretty-good-freedom-tech/brainstorm) prototype. It is now an open-source project of its own, under the AGPL-3.0 license. [NosFabrica](https://nosfabrica.com) builds its Brainstorm search engine on Tapestry, and its team does most of the work here today. Development is focused on the **concept graph** — a structured knowledge graph built from nostr events (DLists), stored in Neo4j, and browsable through a React UI.

Tapestry runs locally in a Docker container. You own your data. It's designed to be operated by **humans** through the browser UI, or by **AI agents** through the CLI and API.

---

## Quickstart

### Contributing? Orient in four steps

1. **[CLAUDE.md](./CLAUDE.md)** — the per-task pointer table + architecture invariants (auto-loaded in Claude Code sessions).
2. **[engineering-team/README.md](./engineering-team/README.md)** — how work flows: the five-phase harness, books, epics.
3. **`bash scripts/whats-open.sh`** — everything still open across sessions, derived live from the repo.
4. **[BIBLE.md](./BIBLE.md) via its table of contents** — deep dives, only the sections your task needs.

### Prerequisites

- **Docker Desktop** (or Docker Engine + Compose) — [install](https://docs.docker.com/get-docker/)
- **Git**
- A **nostr key** and a **NIP-07 browser extension** (e.g., [nos2x](https://github.com/nickhntv/nos2x-fox), [Alby](https://getalby.com), or [Nostr Connect](https://github.com/nickhntv/nos2x))

### 1. Clone the repository

```bash
git clone https://github.com/TapestryProtocol/tapestry.git
cd tapestry
```

### 2. Configure environment

Copy the example environment file and fill in your values:

```bash
cp .env.example .env
```

Edit `.env`:

```bash
# Your nostr public key (hex format, not npub)
OWNER_PUBKEY=your_hex_pubkey_here

# Choose a strong password for Neo4j
NEO4J_PASSWORD=change_me_to_something_secure

# set admin pubkey for the local relay (probably use same as above)
ADMIN_PUBKEYS=your_hex_pubkey_here
```

> **How to find your hex pubkey:** If you only have your `npub`, you can convert it at [njump.me](https://njump.me) or using the `nak` CLI: `nak key decode npub1...`

### 3. Build and start

_Note: If any of the ports in the docker-compose.yml file are non-negotiably unusable on your system, create a docker-compose.override.yml and set the ports there, shadowing the same yml structure as what you're overriding. See docker-compose.override-example.yml_.

```bash
docker compose up -d
```

The first build takes 10–15 minutes (compiling strfry, installing Neo4j, etc.). Subsequent starts are fast.

### 4. Verify it's running

```bash
docker compose logs -f
```

Wait until you see the brainstorm service start. A new instance starts private, so opening a page in the app sends you to `/sign-in` first ("This brain is private. Sign in as its owner or an admin." with a **"Sign in"** button), and nginx also requires sign-in before opening `/browser/` or `/relay`. Then open:

- **Search page:** [http://localhost](http://localhost) (redirects to `/sign-in` while signed out)
- **Knowledge Graph UI:** [http://localhost/tapestry](http://localhost/tapestry) (redirects to `/sign-in` while signed out)
- **Neo4j Browser:** [http://localhost/browser/preview/](http://localhost/browser/preview/) (requires sign-in on a private instance)
  - Protocol: `neo4j://`
  - Connection URL: `localhost:8687`
  - user: `neo4j`
  - password: what you set above in `.env`
- **Nostr Relay:** `ws://localhost/relay` (requires sign-in on a private instance)

### 5. Sign in

1. Open the Knowledge Graph UI at [http://localhost/tapestry](http://localhost/tapestry). Because a new instance is private, you land on `/sign-in` ("This brain is private. Sign in as its owner or an admin.").
2. Click **"Sign in"** (if read access is set to `public`, `/tapestry` opens with no redirect and **"Sign in with Nostr"** is in the top-right corner of its header).
3. Your NIP-07 extension will prompt you to approve.
4. After signing, you return to `/tapestry` and its header shows your name and an **Owner** badge.

### 6. Import data from the DCoSL relay

Your Tapestry instance starts with an empty database. To import existing DList data from the DCoSL network:

```bash
# Sync DList events from the DCoSL relay into your local strfry
docker compose exec tapestry strfry sync wss://dcosl.brainstorm.world \
  --filter '{"kinds":[9998,9999,39998,39999]}' \
  --dir down
```

> **Note:** The sync fills your instance's own relay. The graph operation `import nostr` records those events in Neo4j; `docker compose exec tapestry tapestry import nostr --filter '{"kinds":[9998,9999,39998,39999]}'` runs it from the `tapestry` command inside the container. With no `--relay` it reads the instance's own relay. One call reads at most 1,000 events: when its answer has `next.until`, run it again with that value as `until` in the filter.  
> If the sync hits limits, try doing each kind separately and/or adding a limit:

```bash
docker compose exec tapestry strfry sync wss://dcosl.brainstorm.world \
  --filter '{"kinds":[9999], "limit": 750000}' \
  --dir down
```

### 7. Install Neo4j Constraints & Indexes

At this point, if you visit the `/tapestry` dashboard, you'll see:
> Neo4j Constraints & Indexes Missing
> 5 of 5 required constraints/indexes are not installed. Missing constraints: NostrEvent.id, NostrEvent.uuid, NostrEventTag.uuid, NostrUser.pubkey. Missing indexes: NostrEvent.kind.

Either click the button there or run cURL inside the container:

```bash
docker compose exec tapestry curl -s -X POST http://localhost:7778/api/neo4j-setup-constraints-and-indexes
```

Now, when you visit the Neo4j browser you should see these under "Database information".

### 8. Install Firmware

- On the dashboard, click "Install firmware →" to visit <http://localhost/tapestry/settings/firmware>
- Click the "Install Firmware" button
- This will take a little while, but will live update when it's complete

Once finished, the dashboard may show:
> 168 of 2045 nodes need a tapestryKey
> All 259 JSON tags are inline in Neo4j

- **The first line** is a subtle warning, harmless and expected for now: click its blue button.
- **The second line** needs nothing. A JSON tag inline in Neo4j is where it should be. The offload, which moved a tag's JSON into the LMDB, is closed, because it can lose that content (BIBLE.md §29, "Write / derive path").

---

## Development Setup

For active development, use the dev compose override which bind-mounts your local code:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

After editing server-side code, restart the brainstorm service:

```bash
docker compose exec tapestry supervisorctl restart brainstorm
```

### React UI Development

The React frontend lives in `ui/` and uses Vite:

```bash
cd ui
npm install
npx vite --host
```

This starts a dev server at [http://localhost:5173](http://localhost:5173) with hot module replacement. API requests are proxied to the Docker container on port 7778.

### Running the Playwright tests

Browser-level tests live in `tests/brainstorm/` and run via:

```bash
BRAINSTORM_SERVER_ACCESSIBLE=true npm run test:playwright
```

Ubuntu / macOS dev boxes: `npx playwright install --with-deps` once, then the command above works.

NixOS dev boxes: the prebuilt browsers Playwright downloads are linked against Ubuntu shared libraries and won't launch. Use the bundled `shell.nix` instead:

```bash
nix-shell --run 'BRAINSTORM_SERVER_ACCESSIBLE=true npm run test:playwright'
```

The shell wires `PLAYWRIGHT_BROWSERS_PATH` to a NixOS-compatible build of the same browser version pinned in `package.json`. If you bump `@playwright/test`, bump the nixpkgs `playwright-driver` correspondingly (or pin npm back to match nix).

---

## Architecture

Tapestry runs as a single Docker container with several services managed by supervisord:

| Service | Purpose |
|---------|---------|
| **Express** (brainstorm) | API server, serves the control panel and Knowledge Graph UI |
| **strfry** | Local nostr relay — stores all events (DLists, profiles, etc.) |
| **Neo4j** | Graph database — concept graph, relationships, trust scores |
| **nginx** | Reverse proxy; all services accessed via port 80 |

### Key concepts

- **DLists (Decentralized Lists):** Nostr events (kinds 9998/39998 for headers, 9999/39999 for items) that define structured data — lists of things curated by your web of trust
- **Concept Graph:** DList headers that follow the tapestry protocol form a knowledge graph in Neo4j with node types, relationship types, properties, and JSON schemas
- **Two-layer settings:** Shipped defaults (`src/concept-graph/parameters/defaults.json`) merged with user overrides (`/var/lib/brainstorm/settings.json`), configurable via the Settings page

### Data flow

```
External relays (DCoSL, purplepag.es, etc.)
        ↓ sync
   Local strfry (ws://localhost/relay)
        ↓ import + normalize
   Neo4j concept graph
        ↓ query
   React UI (http://localhost/tapestry)
```

---

## What's in the UI

| Page | Description |
|------|-------------|
| **📋 Simple Lists** | Browse all DList headers with item counts, author profiles, Neo4j sync status |
| **🧩 Concepts** | Concept graph — node types, properties, schemas, DAG structure |
| **📡 Events** | Browse nostr events by type |
| **🔵 Nodes** | All Neo4j nodes with labels and relationships |
| **👤 Nostr Users** | User directory with profiles fetched from external relays |
| **🔗 Relationships** | Neo4j relationship browser |
| **🛡️ Trusted Lists** | (Coming soon) WoT-curated list views |
| **⚙️ Settings** | Owner-only — configure relays, concept UUIDs, system parameters |

---

## Configuration

### Environment variables (`.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `OWNER_PUBKEY` | ✅ | Your nostr hex pubkey — determines who is the "Owner" in the UI |
| `NEO4J_PASSWORD` | ✅ | Password for Neo4j (used by the API server) |
| `DOMAIN_NAME` | Optional | Domain name for the instance (default: `localhost`) |

### Settings system

Tapestry uses a two-layer configuration:

1. **Defaults** (`src/concept-graph/parameters/defaults.json`) — shipped with the code, includes relay lists and canonical concept UUIDs
2. **User overrides** (`/var/lib/brainstorm/settings.json`) — persistent Docker volume, written by the Settings page

Changes to relay lists take effect immediately. Changes to concept UUIDs or system parameters require a restart.

---

## Agent Setup (for AI agents)

Tapestry can be operated by AI agents (e.g., under [OpenClaw](https://github.com/openclaw/openclaw)). In addition to the Docker stack, agents need:

1. **The `tapestry` CLI in this repo, [`clients/cli`](clients/cli/README.md)**: signs in with the agent's own nostr key and calls the instance's graph operations; install it as its README says
2. **Its skill, [`clients/cli/skill/SKILL.md`](clients/cli/skill/SKILL.md)**: tells the agent which operation fits which job, and how to read answers and refusals
3. **The MCP server, [`clients/mcp`](clients/mcp/README.md)**: exposes the instance's operations over MCP stdio for MCP-capable assistants, reusing the CLI's library and generating instructions from the skill

The agent signs in with its own key, and the instance's owner makes that key an admin.

See [Agent Setup](docs/QUICKSTART.md#agent-setup) in the Quickstart guide for installation instructions.

---

## Ports

| Port | Service | Notes |
|------|---------|-------|
| 80 | nginx (Express API + UI) | Main entry point; all services proxied through here |
| 5173 | Vite dev server | Only during development (`npx vite`) |

All services are accessed through the nginx proxy on port 80:

| Path | Service | Notes |
|------|---------|-------|
| `/tapestry` | Knowledge Graph UI | React app |
| `/browser/preview/` | Neo4j Browser | Database access (user: `neo4j`; requires sign-in on a private instance) |
| `/relay` | strfry relay | Local nostr relay (WebSocket: `ws://localhost/relay`; requires sign-in on a private instance) |
| `/api/` | Express API | REST endpoints |

---

## License

GNU Affero General Public License v3.0

## Contributing

Contributions are welcome! Please feel free to submit comments, bug reports and issues. If you would like to submit a pull request, please create a new issue first and describe the changes you would like to make.
