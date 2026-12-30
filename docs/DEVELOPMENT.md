# Development Guide

## Setup

### Dev mode (bind-mount local code)

Use the dev compose override to mount your local repo into the container:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

This bind-mounts the repo at `/usr/local/lib/node_modules/brainstorm` inside the container, so edits to server-side code are reflected immediately after restarting the service:

```bash
docker compose exec tapestry supervisorctl restart brainstorm
```

### Keep dev publishes off the live network (recommended)

By default the app publishes signed events to **public relays** as well as your local strfry — so anything you publish while testing (tags, follows, pins, notes) is signed with **your dev key** and lands on the live network, where others can pick it up. Irreversible.

Keep every publish on your local relay: sign in as the owner and turn off **"Publish to outside relays"** at the top of **Settings → Relays**. That switch wins over everything else.

On a fresh instance where nobody has used the switch yet, you can instead start it off in `docker-compose.override.yml` (gitignored, per-machine) under the `tapestry` service. Once the switch has been used, this variable no longer decides anything:

```yaml
    environment:
      - BRAINSTORM_PUBLISH_LOCAL_ONLY=true
```

Recreate (`docker compose up -d`) and **verify** — read the answer, not the variable:

```bash
docker exec tapestry curl -s localhost:7778/api/publish-policy
# switch used  -> {"success":true,"allowExternalPublish":false,"source":"owner"}
# variable set -> {"success":true,"allowExternalPublish":false,"source":"configuration"}
```

With it off, the strfry router's streams and the negentropy syncs run download-only, and the legacy kind-10040 routes send to this instance's own relay only. Full reference: [CONFIGURATION.md → Publish policy](./CONFIGURATION.md#publish-policy-external-publish-guard).

### Host-side tools on a private stack

A fresh stack is private; `BRAINSTORM_READ_ACCESS=public` in `.env` keeps tools that call it from the host working (see [CONFIGURATION.md → Read access](./CONFIGURATION.md#read-access-private-or-public)).

### When a new dep lands

If a teammate adds a dependency to `package.json` and a fresh `docker compose ... up -d` crash-loops brainstorm with `Error: Cannot find module 'X'`, the named volume `tapestry-node-modules` is stale. The dev override bind-mounts the local repo over `/usr/local/lib/node_modules/brainstorm` and then overlays the preserved named volume on its `node_modules/` — so the container sees the new `package.json` from your checkout but an older `node_modules/` from the last container build. Reinstall inside the container against the live `package.json`, then restart:

```bash
docker exec tapestry bash -c 'cd /usr/local/lib/node_modules/brainstorm && npm install --no-audit --no-fund'
docker exec tapestry supervisorctl restart brainstorm
```

### React UI (Vite dev server)

The frontend lives in `ui/` and uses Vite for development:

```bash
cd ui
npm install
npx vite --host
```

This starts a dev server at [http://localhost:5173](http://localhost:5173) with hot module replacement. API requests are proxied to the Docker container on port 7778 (configured in `ui/vite.config.js`).

> **Known issue:** The Vite dev server gets SIGKILL'd approximately every 30 minutes, likely due to memory pressure. Just restart it when this happens. The production build (served by Express at `/` via port 80) is not affected.

### Building for production

```bash
cd ui
npm run build
```

This outputs to `dist/` at the repo root, which is served by the Express server at `/`.

### Run an instance from a checkout

This is for a test run or an agent's rehearsal that wants a throwaway instance without building the image. Brains keep running in their container, and nothing here changes how one runs. Don't keep anything in an instance from a checkout that you'd miss: `down` deletes the graph with the containers.

You need Docker, node 20 or later, and `npm ci` run at the checkout's root. The command starts `neo4j:5.26` and `redis:7-alpine` in containers of its own and runs the server from the checkout with node.

Make the admin's key with the external CLI, in a folder you choose, and start the instance with its npub as `--admin`:

```bash
npm ci
CLI="$PWD/clients/cli/bin/tapestry.js"
tapestry() { node "$CLI" "$@"; }       # or install the CLI as clients/cli/README.md says
export TAPESTRY_HOME="$(mktemp -d)"     # the CLI's key and sign-ins, for this run only
tapestry key new                        # prints the key's npub
node scripts/run-from-checkout.js up --admin <npub>
```

`up` prints its progress on stderr and one line of JSON on stdout: the name, the run folder, the URL (`http://127.0.0.1:17778` unless you gave `--port`), the assistant's pubkey, the admins and the owner. The key can't live in the run folder, because `up` wants that folder empty and the key comes first.

Sign in, and put the firmware in:

```bash
tapestry use http://127.0.0.1:17778
tapestry whoami                                       # admin
tapestry lifecycle status
tapestry lifecycle migrate --migration tapestry-keys
tapestry lifecycle seed-firmware
tapestry lifecycle status                             # the firmware, seeded
```

On a fresh instance, run `lifecycle migrate --migration tapestry-keys` before the first `lifecycle seed-firmware`. The graph is empty, so the migration has no node to change and takes no backup; it adds the `tapestry_key` rule. Later, with data in the graph, it may want a backup first, and a backup can't be taken from a checkout. `up` leaves it to you because an admin runs it signed in, and its change entry names that admin.

Take it down, then delete the CLI's folder yourself (`down` doesn't know it):

```bash
node scripts/run-from-checkout.js down
rm -rf "$TAPESTRY_HOME"
```

`down` stops the server, removes the two containers with their volumes and deletes the run folder. It checks each before it acts. It stops a pid only when its command line holds the `bin/control-panel.js` of the checkout that `run.json` names and the run's id, and the process started when `up` recorded; it removes a container only when it carries the label `tapestry.run-from-checkout.run=<run id>`; anything else is left alone and named. It refuses a `run.json` that another user owns, or whose fields aren't the ones `up` writes, and one written while `docker` answered from another daemon (another context or `DOCKER_HOST`); then it changes nothing. If `run.json` is lost, `docker ps -a --filter label=tapestry.run-from-checkout.run` finds the containers. If `up` fails or is interrupted, it saves each container's log to `logs/neo4j.log` and `logs/redis.log`, stops what it started, and keeps the run folder for you to read; `down` then removes it. `node scripts/run-from-checkout.js status` says what is running and changes nothing.

`up` takes these flags:

- `--admin <npub or hex>`, required, and more than once for more admins. It takes a public key and refuses an nsec.
- `--owner <npub or hex>`. Without it the owner is `unassigned`, as a container writes a missing owner.
- `--name <name>`, `default` if not given: 1 to 24 characters of `a-z`, `0-9` and `-`. It names the containers, `tapestry-checkout-<name>-neo4j` and `tapestry-checkout-<name>-redis`, and the default run folder. Two runs with different names and ports run side by side.
- `--run-dir <path>`, `tapestry-checkout-<name>` under the system's temp folder if not given. It must be empty and yours, or not exist yet in a folder that does, and lie outside the checkout. Its path, and the checkout's, can't hold `'`, which the server's conf reader stops at.
- `--port <n>`, `--bolt-port <n>` and `--redis-port <n>`: 17778, 17687 and 16379 by default, each published on `127.0.0.1` alone. `up` refuses a port that is taken before it starts anything.

`down` and `status` take `--name` and `--run-dir`, for a run that `up` was given them for.

What the instance writes as it starts and through the steps above goes in the run folder, readable by your user alone. The server's `TMPDIR` is the run's `tmp/`. A few routes and `lib/publish.js` write to fixed paths under `/tmp` when they're called, and those files land outside the folder. The run folder holds:

- `run.json`: the run's id, name, folder, checkout and ports, its containers, the server's pid and command line, the assistant's pubkey, the admins and the owner. It holds no secret.
- `brainstorm.conf`: rendered from `config/brainstorm.conf.from-checkout.example`. It holds the Neo4j password and the session secret, made for this run.
- `neo4j.env`: the Neo4j password, handed to the container with `--env-file`.
- `data/`: the data folder, with the settings, the key store (`secure-keys/`, where the assistant's key is), the LMDB store and the backups folder.
- `logs/`: the logs, `server.log` among them, and `neo4j.log` and `redis.log` after a failed `up`.
- `router/` and `home/`: where the router's config would go, and the server's `HOME` and working folder.
- `tmp/`: the server's `TMPDIR`.

`up` turns two settings for the server. `CONTROL_PANEL_HOST=127.0.0.1` makes it listen on loopback alone, and `TAPESTRY_LOCAL_TRUST=off` judges every request by its sign-in, since every process on the machine and every page open in its browser can reach loopback. See [CONFIGURATION.md, where the server listens and whom it trusts](./CONFIGURATION.md#where-the-server-listens-and-whom-it-trusts). The server's environment is built from `PATH`, `LANG`, the conf and the run's own settings and nothing else, so a variable in your shell can't steer it.

Redis has no password. It is published on `127.0.0.1` alone, so another machine can't reach it. Any process on this machine can, whichever user runs it, and a process that reaches Redis can write a signed-in session for itself, an admin's among them. Run an instance from a checkout on a machine whose users you trust. A password for Redis needs a change to the server's Redis client, which this command doesn't make.

A run from a checkout doesn't run:

- strfry and the router. Every relay in the conf is `ws://127.0.0.1:9`, where nothing listens, and every publish stays on the instance.
- Meilisearch, so a search answers as it would with Meilisearch down.
- The task queue and its scheduled jobs.
- The UI build. The instance serves the API and the CLI; build `ui/` as above if you want the pages.
- `lifecycle backup` and `restore`, and any migration that needs a backup first. They call `supervisorctl`, `runuser` and `neo4j-admin`, which only the container has.
- The scripts the server starts by the container's install path: the algorithms, the pipeline, negentropy and the customer jobs.
- `POST /api/firmware/install`, which with local trust off refuses with a 409 and installs nothing. Put firmware in with `lifecycle seed-firmware`.

## Testing

First-time Playwright runs require `npx playwright install` to download the headless browser (~200MB; one-time per machine).

## Project Structure

```
tapestry/
├── docker-compose.yml          # Production compose
├── docker-compose.dev.yml      # Dev override (bind-mounts code)
├── Dockerfile                  # Container build
├── README.md
├── docs/                       # Documentation
│   ├── QUICKSTART.md
│   ├── ARCHITECTURE.md
│   ├── CONFIGURATION.md
│   ├── DEVELOPMENT.md          # (this file)
│   └── legacy/                 # Old Brainstorm docs
│
├── src/                        # Server-side code
│   ├── api/                    # Express API endpoints
│   │   ├── index.js            # Route registration
│   │   ├── auth/               # NIP-07 authentication
│   │   ├── neo4j/              # Neo4j queries + event sync
│   │   ├── profiles/           # Profile fetching from external relays
│   │   ├── settings/           # Settings API (owner-only)
│   │   └── strfry/             # Strfry scan + publish
│   ├── config/
│   │   └── settings.js         # Two-layer settings loader
│   └── concept-graph/
│       └── parameters/
│           ├── defaults.json   # Shipped defaults (git-tracked)
│           └── defaults.conf   # Legacy shell format (deprecated)
│
├── ui/                         # React frontend (Vite)
│   ├── src/
│   │   ├── App.jsx             # Router (routes at /, /tapestry, /explorer, and more)
│   │   ├── main.jsx            # Entry point
│   │   ├── styles.css          # Global styles (dark theme)
│   │   ├── api/                # API clients (relay, cypher)
│   │   ├── components/         # Shared components
│   │   │   ├── AuthorCell.jsx  # Clickable author with avatar
│   │   │   ├── Breadcrumbs.jsx
│   │   │   ├── DataTable.jsx
│   │   │   ├── Header.jsx      # Auth UI + user dropdown
│   │   │   └── Layout.jsx      # Sidebar + main content
│   │   ├── context/
│   │   │   └── AuthContext.jsx  # NIP-07 auth state
│   │   ├── hooks/
│   │   │   ├── useCypher.js    # Neo4j query hook
│   │   │   └── useProfiles.js  # Profile fetching with cache
│   │   └── pages/              # Route pages
│   │       ├── concepts/       # Concept graph browser
│   │       ├── events/         # Event browser
│   │       ├── lists/          # DList browser + forms
│   │       ├── nodes/          # Neo4j node browser
│   │       ├── settings/       # Settings page (owner-only)
│   │       └── users/          # Nostr user directory
│   └── vite.config.js          # Vite config (proxy to :7778)
│
└── scripts/                    # Build + setup scripts
```

## Adding a new page

1. **Create the component** in `ui/src/pages/<section>/`
2. **Add the route** in `ui/src/App.jsx` — nest under the appropriate parent
3. **Add to sidebar** (if top-level) in `ui/src/components/Layout.jsx`
4. Breadcrumbs work automatically from route `handle.crumb` properties

## Adding a new API endpoint

1. **Create the handler** in `src/api/<module>/`
2. **Register the route** in `src/api/index.js`
3. **Restart brainstorm:** `docker compose exec tapestry supervisorctl restart brainstorm`

### Auth middleware

For owner-only endpoints, use `requireOwner` from `src/api/settings/settingsApi.js`:

```javascript
const { requireOwner } = require('./settings/settingsApi');
app.get('/api/my-endpoint', requireOwner, handler);
```

## Useful commands

```bash
# View container services
docker compose exec tapestry supervisorctl status

# Restart a specific service
docker compose exec tapestry supervisorctl restart brainstorm
docker compose exec tapestry supervisorctl restart neo4j

# Run a Cypher query
docker compose exec tapestry bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME="$NEO4J_USER"; echo "MATCH (n) RETURN count(n)" | cypher-shell'

# Scan strfry events
docker compose exec tapestry strfry scan '{"kinds":[39998]}'

# Sync from an external relay
docker compose exec tapestry strfry sync wss://dcosl.brainstorm.world \
  --filter '{"kinds":[9998,9999,39998,39999]}' --dir down

# Check container resource usage
docker stats tapestry
```

## Conventions

- **Dark theme:** All UI uses CSS variables defined in `styles.css` (e.g., `var(--bg-primary)`, `var(--text)`, `var(--accent)`)
- **Author display:** Always use the shared `AuthorCell` component — it shows avatar + name and links to the user profile
- **Profile fetching:** Use the `useProfiles` hook — it handles caching and async loading
- **Tables:** Use the `DataTable` component for consistent styling and row click behavior
- **Neo4j queries:** Use the `useCypher` hook for React components, or `POST /api/neo4j/query` with a JSON body `{ "cypher": "...", "params": {...} }` for server-side (the legacy `GET /api/neo4j/run-query?cypher=` was removed 2026-07-19 — it leaked the Neo4j credential and was shell-injectable)
