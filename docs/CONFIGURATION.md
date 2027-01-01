# Configuration Guide

## Environment Variables

Set in `docker-compose.yml` under `environment`:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OWNER_PUBKEY` | ✅ | — | Hex pubkey of the instance owner. Determines who gets Owner role in the UI. |
| `NEO4J_PASSWORD` | ✅ | — | Password for Neo4j database. Used by the Express API. |
| `DOMAIN_NAME` | No | `localhost` | Domain name for the instance. Used in nginx config. |
| `TAPESTRY_FIRMWARE_ON_BOOT` | No | unset (firmware is a manual step) | When exactly `true`, a fresh instance installs firmware once Neo4j is up. Safe on every start: firmware already installed means nothing happens. |
| `NEO4J_BROWSER_URL` | No | `http://<DOMAIN_NAME>:7474` | Where the UI's Neo4j link points. Set it when the instance sits behind a proxy and publishes no Neo4j port. |
| `BRAINSTORM_PUBLISH_LOCAL_ONLY` | No | unset (publish externally) | The **starting** publish setting: when exactly `true`, publishing starts on the local relay only. Once the owner uses the switch on Settings → Relays, the switch wins. See "Publish policy" below. |
| `CHECK_WIRE` | No | `off` on firmware v1, `enforce` on v2 | What happens to a graph write that breaks a firmware rule somewhere new: `report` logs it after the write is kept, and never fails a write, `enforce` refuses it, `off` checks nothing. Also read from `brainstorm.conf`. See [the check wire](../src/operations/checkwire/README.md). |
| `TAPESTRY_TIMING` | No | unset | `log` writes one line to the control panel's log for each graph operation called over HTTP: how long it took, by part, and its five slowest database statements, their text without their values. The same times by part are always in each answer's `Server-Timing` header, whatever this says. See `src/operations/timing.js`. |
| `BRAINSTORM_READ_ACCESS` | No | unset (`private` for a new instance; one that already held data stays public until its owner chooses) | Who may read this instance: `private` or `public`. Only the exact word `public` opens it to every visitor. Once the owner has saved a choice, that choice wins. See "Read access" below. |

### Publish policy (external-publish guard)

Whether this instance sends its events to relays other than its own strfry. The owner sets it with the **"Publish to outside relays"** switch at the top of **Settings → Relays** (publish-switch ADR 0001, after event-tagging ADR 0002). `src/api/publish-policy/index.js` is the one reader, and it decides in this order:

1. `settings.json` exists but can't be read or parsed, or doesn't hold a JSON object (`null`, `[]`, a bare string or number) → **local only** (`source: "unreadable"`). The switch then refuses to save rather than overwrite the file's other settings, so the page can't fix it: repair it in the container (`docker exec tapestry cat /var/lib/brainstorm/settings.json`, then rewrite it as a JSON object, `{}` at the least) and the next read picks it up with no restart.
2. `settings.json` holds `publishPolicy.allowExternalPublish`, which the switch writes → **the owner's choice wins** (`source: "owner"`).
3. `BRAINSTORM_PUBLISH_LOCAL_ONLY` in the environment, then in `/etc/brainstorm.conf` → local only when exactly `true` (`source: "configuration"`).
4. Otherwise → publish outside (`source: "default"`).

So `BRAINSTORM_PUBLISH_LOCAL_ONLY` is only the **starting point**. Once anyone has used the switch on an instance, setting the variable changes nothing there; check the answer, not the variable. Only the owner (or a direct-local caller) can change the switch: `PUT /api/publish-policy` with `{"allowExternalPublish": true|false}`. The general `/api/settings` routes refuse `publishPolicy`. Every read goes to the files, so a change reaches the next publish with no restart.

Who obeys it today:
- the browser's publish path (`ui/src/utils/nostrPublish.js`: pubkey tags, tag pins, profile actions, concept publish, …), which asks before **every** publish and **fails closed**: anything but an answer saying `allowExternalPublish: true` keeps the event on the local relay;
- the server publishers that ask `isPublishLocalOnly()`: the Assistant's profile, relay list, self-Map (also `/api/sba/self-map`), duties and identification tags, DList curation, and `export nostr`.

- the strfry router, the negentropy syncs and the legacy kind-10040 routes: while local-only, **uploads run download-only**. A stream or sync saved as `both` runs as `down`, one saved as `up` doesn't run, and a `down` one runs as saved. Nothing saved is rewritten: `router-state.json` and the preset store keep every direction, so turning the switch back on restores them. The router follows a change of the switch within seconds, with no other action; a router save, toggle or restart answers `pausedByLocalOnly` with the streams it changed. A one-shot sync answers `downloadOnly: true` and a note, or for `up` `code: "local-only"` (the streaming sync sends that as one `skipped` event, which the page shows); a scheduled preset that can't run records `lastRun.skipped` (skipped, not failed) and one that ran download-only records `lastRun.downloadOnly`. The kind-10040 routes send to this instance's own relay (`BRAINSTORM_RELAY_URL`) only, or nowhere without one, and answer `localOnly`. Settings → Relays says all this beside the streams and presets.

Not covered: the stale `public/kg/` bundle, the orphaned sync scripts `src/manage/negentropySync/syncDCoSL.sh` and `src/pipeline/batch/negentropySync.sh`, the unused router configs under `setup/`, and `src/algos/nip85/publish_nip85_30382.js` (reached only through a script nothing calls). Each has an `OPEN.md` row.

**Recommended for local dev** so your dev key never appears on public relays: turn the switch off on Settings → Relays. On a fresh instance where nobody has used it yet, you can instead start it off in `docker-compose.override.yml` (a gitignored, per-machine file) under the `tapestry` service:

```yaml
services:
  tapestry:
    environment:
      - BRAINSTORM_PUBLISH_LOCAL_ONLY=true
```

then recreate the container (`docker compose up -d`).

**Verify it's engaged** (don't assume) — query the policy endpoint:

```bash
docker exec tapestry curl -s localhost:7778/api/publish-policy
# local only -> {"success":true,"allowExternalPublish":false,"source":"owner"}
# outside    -> {"success":true,"allowExternalPublish":true,"source":"default"}
```

`source` says what decided it: `owner` (the switch), `configuration` (the variable), `default`, or `unreadable` (a broken `settings.json`, which keeps everything local).

### Firmware safety (firmware's own items)

Whether the graph operations keep firmware's own concepts, memberships, set links and nodes locked (firmware-safety-switch ADR 0002; BIBLE §7). It is stored in `settings.json` as `firmwareSafety`, `{"on": true}` or `{"on": false}`, and `src/api/firmware-safety/index.js` reads it at every call, so a change reaches the next graph operation with no restart. There is no environment variable and no `brainstorm.conf` setting:

1. `settings.json` can't be read or parsed → **on** (`source: "unreadable"`).
2. `settings.json` holds `firmwareSafety` with a boolean `on` → **the owner's choice** (`source: "owner"`).
3. Otherwise → **on** (`source: "default"`).

Only the owner (or a direct-local caller) can change it: `PUT /api/firmware-safety` with `{"on": true|false}`; the owner, admins and the instance itself can read it with `GET /api/firmware-safety`. The general `/api/settings` routes refuse `firmwareSafety`. It stays off until the owner turns it back on. While it is off, everyone who can write may change firmware's own items, except a few its code relies on by name, which need `acceptBreaking` (the operations catalog's Conventions say which).

### Read access (private or public)

Who may read this instance through its web app and its API (ADR security-auth-exposure/0012). There are two values:

- `private`, the default, answers the owner, an admin and a direct-local caller. Anyone else is sent to the sign-in page, or gets a 401 from the API. An account that is neither the owner's nor an admin's gets the same answer.
- `public` answers every visitor. What a visitor may do is still decided route by route.

This setting governs the app's pages, files and API. On a brain the launcher makes, the brain's web server and the edge ask the app before the relay path and the database paths too. On any other install, treat what is in the instance as readable by anyone who can reach it. On a private instance the optional search service can't read the relay until it has a way in of its own. [`deploy/RUNBOOK.md`](../deploy/RUNBOOK.md) says where a hosted brain stands.

The first of these that is set decides:

1. the owner's `private`, which is kept in `read-access.json` in the data folder as well as in `settings.json`
2. the owner's saved choice (`readAccess.mode` in `settings.json`)
3. a `read-access.json` that is there but can't be read or names no mode, which means `private`
4. `BRAINSTORM_READ_ACCESS` in the environment
5. the same name in `/etc/brainstorm.conf`
6. what this instance recorded in `read-access.json` at its first start

A brain its owner closed stays closed until the owner opens it. That holds when `settings.json` is lost or replaced, and when the environment says `public`.

With none of these set it is `private`. A misspelled value means `private`, and so does a `settings.json` that can't be read. An empty value in the environment or the conf counts as not set. `src/lib/readAccess.js` finds the value again for each request.

Inside a container `/etc/brainstorm.conf` is written anew at each start, so set the environment there. The conf file is for a server run outside a container. There the setting is a plain `NAME=value` line, with or without `export` before it. When several such lines name it, the last one counts. A value that isn't one plain word opens nothing. Anything else that bash can do in that file isn't followed.

The record only moves from public to private. If the environment or the conf file says `private` when the app starts, a record that said public becomes private, and the instance stays private after that value is removed.

A private instance still answers everyone on this short list:

- the sign-in page, with its code, styles, fonts and icon
- the sign-in and sign-out routes, and `GET /api/auth/status`
- while passkeys are on, the four routes that sign in with a passkey or use a setup link
- `GET /api/ready`, which health checks ask
- `/robots.txt`, which tells every crawler to stay out

Everything else is closed. That includes the Assistant's avatar under `/generated` and the names in `/.well-known/nostr.json`, so on a private instance the avatar doesn't load in other apps and those names don't resolve.

**To set it when you start the container**, put `BRAINSTORM_READ_ACCESS=public` in `.env` and run `docker compose up -d`.

**To change it from inside**, the owner opens **Settings → Accounts** and answers `Who can read this brain`. An admin sees it and can't change it. The same change over the API is `PUT /api/read-access` with `{"mode": "private"}` or `{"mode": "public"}`, from the owner or a direct-local caller. It takes effect on the next request, with no restart, and from then on the variable changes nothing on that instance. The status of the answer says whether the choice was saved, and `mode` says what is in force. While `settings.json` can't be read, `private` can still be saved and `public` is refused. The general `/api/settings` routes refuse `readAccess`.

**To see what is in force**, look there, or ask the API. `GET /api/read-access` answers the owner, admins and direct-local callers. From inside the container:

```bash
docker exec tapestry curl -s localhost:7778/api/read-access
# nothing set, new instance -> {"success":true,"mode":"private","source":"first-start","leftPublicByUpgrade":false,"leftPublicSince":null}
```

`source` says what decided it: `owner`, `environment`, `conf`, `first-start`, `default`, or `unreadable` (a `settings.json` that can't be read). `first-start` also stands for a damaged `read-access.json`. The owner's saved `public` still opens an instance with one.

**Upgrading an instance that already holds data** leaves it public if nothing above is set, until its owner chooses. `leftPublicByUpgrade` is then `true`, and `leftPublicSince` gives the date. A new instance starts private.

### Passkeys

The owner can sign in with a passkey, which a device keeps and approves with a fingerprint, a face or its code. It gives the same session as the owner's Nostr key, and the Nostr key goes on working. Passkeys are off unless you turn them on. A brain made from `deploy/templates/brain.compose.yml` has them on.

| `TAPESTRY_PASSKEYS` | What it does |
|---------------------|--------------|
| unset, empty or `off` | Passkeys are off. The routes aren't there, and no file is made. |
| `on` | They work at `https://` followed by `DOMAIN_NAME`, and at no other address. `DOMAIN_NAME` must be a full host name, without a port. With an IP address, `localhost` or nothing there, passkeys stay off, and a line at start says why. |
| `http://localhost:<port>` | They work at that address, for trying them out. Every instance on `localhost` shares them. |

Any other value stops the server at start. To turn them on, put `TAPESTRY_PASSKEYS=on` in `.env` and run `docker compose up -d`. If `DOMAIN_NAME` changes later, the passkeys made before stop working. Turning passkeys off ends every sign-in made with one. Turned on again, the passkeys work as before, and the owner signs in again.

**The first passkey.** On a brain, an owner whose browser has a Nostr signer adds it in Settings, on the Passkeys card, and approves with the Nostr key. Anywhere else it takes a link, which you make on the host:

```bash
docker exec tapestry node /usr/local/lib/node_modules/brainstorm/bin/passkey-link.js
```

Open the link on the device that will keep the passkey. It works once, for 15 minutes (`--minutes 60` makes it an hour), and a newer link cancels it. Whoever opens it first can sign in as the owner, so give it to nobody else. An owner who has lost every passkey can use a new link, or sign in with the Nostr key, remove the lost ones in Settings and add a first one again. After the first, the owner can add another by approving with one they have.

**In the browser,** the sign-in page of a private brain has a second button, "Sign in with a passkey". Settings has a Passkeys card for the owner, to add and remove passkeys and to make a link for another device.

**To see or remove passkeys** on the host, add `--list`, or `--remove` and a number from the list, to the same command. Both also work while passkeys are off. Removing a passkey ends the sessions it opened at their next request. A relay or database connection that is already open may last until it closes. The device goes on showing the passkey until the person deletes it there.

**The files** are in `passkeys/` in the data folder. They hold the public half of each passkey, and nothing that signs in. `audit.log` there has a line for each link, new passkey, sign-in and removal. For a link, a new passkey and a removal it says what approved it. `refused.log` has the refused tries. The instance's own backup leaves the folder out. If you put back a copy of the whole data folder that you made by hand, delete `passkeys/` first, or a passkey removed since the copy works again.

### Where the server keeps its files

The server reads each of these when it uses the path, so a server run from a checkout, outside the container, can keep its files in a folder of its own. The container needs none of them: unset, or set as `config/brainstorm.conf.template` sets them, each gives the path the server has always used. An empty value counts as unset.

| Variable | Default | What it moves |
|----------|---------|---------------|
| `BRAINSTORM_BASE_DIR` | `/var/lib/brainstorm` | The data folder: settings, keys, customers, backups, the LMDB store and the rest of the server's state. |
| `BRAINSTORM_LOG_DIR` | `/var/log/brainstorm` | The log folder, including the task queue's `taskQueue/events.jsonl`. |
| `BRAINSTORM_CONF_PATH` | `/etc/brainstorm.conf` | The conf file the server reads its keys from. |
| `BRAINSTORM_ROUTER_CONFIG_PATH` | `/etc/strfry-router-tapestry.config` | The strfry router config the server writes when the owner saves router settings. The container's supervisord and entrypoint still use the default path. |
| `TAPESTRY_LMDB_LEGACY_PATH` | `$HOME/.tapestry/lmdb` | Where the LMDB store lived before it moved into the data folder. At its first open, the store moves a store found here into the data folder; a test instance points this at an empty folder so it never takes a developer's own store. |
| `BRAINSTORM_SECURE_STORAGE_ENV` | the first of `/etc/brainstorm/secure-storage.env`, `$HOME/.brainstorm/secure-storage.env` and the checkout's `config/secure-storage.env` that exists | The one secure-storage env file the control panel loads at start. |

### Where the server listens and whom it trusts

The control panel reads these three from its environment when it starts. Unset, the server listens, trusts and keeps its session as it always has. `CONTROL_PANEL_HOST` and `TAPESTRY_LOCAL_TRUST` are for a server run from a checkout: no container sets them, and neither belongs in `docker-compose.yml`. `TAPESTRY_SECURE_COOKIE` is for an instance behind a proxy that ends HTTPS.

| Variable | Default | What it does |
|----------|---------|--------------|
| `CONTROL_PANEL_HOST` | unset (every interface) | The address the control panel listens on, passed to node as given. Unset or empty, it listens on every interface, which the container needs: nginx and the published port reach it there. A run from a checkout sets `127.0.0.1` (`localhost` may resolve to `::1` alone). |
| `TAPESTRY_LOCAL_TRUST` | unset (on) | `on` or `off`; unset or empty means on. On, a request from loopback with no `X-Forwarded-For` or `X-Real-IP` is a local caller and may call every route, the owner's own included. `off` judges every request by its sign-in. It is for a run from a checkout, where every process on the machine and every page open in its browser reaches loopback. In a container, `off` stops the scheduled jobs and firmware on boot, which call the app over loopback with no sign-in, so no container sets it. With `off`, `POST /api/firmware/install` refuses the owner, the one signed-in caller it takes, with a 409 that names this setting, since the server would refuse every write the install makes to itself: put firmware in from a checkout with `lifecycle seed-firmware`. Any other value stops the server at start. |
| `TAPESTRY_SECURE_COOKIE` | unset (off) | `on` or `off`; unset or empty means off. `on` marks the session cookie `Secure`, so a browser sends it over HTTPS only. Turning it on signs everyone out once. After you turn it off again, a browser may keep the old `Secure` cookie and refuse the cookie of a sign-in over plain HTTP at the same host name, so that sign-in doesn't hold until the old cookie is cleared or expires. It is for an instance that people reach over HTTPS through a proxy, and the proxy's `X-Forwarded-Proto: https` must reach the app: check one sign-in after you turn it on. Either step of a sign-in that did not arrive over HTTPS is answered 400 with the code `https-required`, and so is a local caller's. A local caller needs no session, so its reads and writes go on as before. A server that ends HTTPS itself (`USE_HTTPS=true`) marks its cookie `Secure` with or without this setting. Any other value stops the server at start. |

## Two-Layer Settings System

Tapestry uses a two-layer configuration pattern:

```
defaults.json (shipped with code, read-only)
     +
settings.json (user overrides, persistent volume)
     =
merged config (used at runtime)
```

### Layer 1: Defaults

**File:** `src/config/defaults.json`

This file ships with the code and is tracked in git. It contains sensible defaults for all settings. **Do not edit this file directly** — your changes will be overwritten on updates.

### Layer 2: User Overrides

**File:** `/var/lib/brainstorm/settings.json` (inside Docker)

This file lives on the persistent `tapestry-data` volume. It's created automatically when you change settings through the UI. It contains **only the values you've changed** — everything else falls through to defaults.

### How merging works

At runtime, `getSettings()` deep-merges the two layers. For example:

```json
// defaults.json
{
  "aRelays": {
    "aProfileRelays": ["wss://purplepag.es", "wss://profiles.nostr1.com"],
    "aDListRelays": ["wss://dcosl.brainstorm.world"]
  }
}

// settings.json (user override)
{
  "aRelays": {
    "aProfileRelays": ["wss://purplepag.es", "wss://profiles.nostr1.com", "wss://relay.damus.io"]
  }
}

// merged result
{
  "aRelays": {
    "aProfileRelays": ["wss://purplepag.es", "wss://profiles.nostr1.com", "wss://relay.damus.io"],
    "aDListRelays": ["wss://dcosl.brainstorm.world"]
  }
}
```

Arrays are **replaced** (not concatenated). Objects are **deep-merged**.

## Settings Reference

### Relays (`aRelays`)

All relay lists are arrays of WebSocket URLs (`wss://` or `ws://`). Changes take effect **immediately** — no restart needed.

> **Each Tapestry instance's strfry is self-contained.** Firmware install populates list headers (kind 39998) locally; users' publishes write list items (kind 39999) to local strfry plus configured external relays via `publishEverywhere`. The relay defaults below are pointers to *other* instances and public relays you might choose to read from or write to — not authoritative external sources your instance depends on. `dcosl.brainstorm.world` is just another instance's public-facing relay; treat it as a convenient cross-instance mirror, not a canonical pool. See [BIBLE.md §14 "Router Presets"](../BIBLE.md#router-presets) for the full architectural framing.

| Key | Default | Kinds | Purpose |
|-----|---------|-------|---------|
| `aProfileRelays` | `purplepag.es`, `profiles.nostr1.com` | 0 | Fetch user profiles (name, avatar, etc.) |
| `aPopularGeneralPurposeRelays` | `relay.damus.io`, `relay.primal.net`, `nos.lol`, `relay.nostr.band` | Various | General-purpose relays for broad reach |
| `aDListRelays` | `dcosl.brainstorm.world` | 9998, 9999, 39998, 39999 | Optional cross-instance mirror for DList events (headers and items). Local strfry is the source of truth; this list controls *where else* to read/write. |
| `aWotRelays` | `wot.grapevine.network` | 3, 1984, 1000 | Web of trust signals (follows, reports, mutes) |
| `aTrustedAssertionRelays` | `nip85.nostr.band`, `nip85.brainstorm.world`, `nip85.nostr1.com` | 30382–30385 | NIP-85 trusted assertions |
| `aTrustedListRelays` | `nip85.brainstorm.world`, `dcosl.brainstorm.world` | 30392–30396 | NIP-85 trusted lists |
| `safeModeRelays` | `nip85.brainstorm.world`, `dcosl.brainstorm.world`, `wot.grapevine.network` | Various | Minimal relay set for safe mode |
| `aOutboxRelays` | *(empty)* | Various | Outbox model publishing |

### Concept UUIDs (`conceptUUIDs`)

These identify the canonical DList headers that define the knowledge graph schema. They're in `a-tag` format: `kind:pubkey:d-tag`. Changes **require a restart**.

| Key | Description |
|-----|-------------|
| `relationship` | The "Relationships" concept — parent of all relationship type definitions |
| `relationshipType` | The "Relationship Types" concept |
| `nodeType` | The "Node Types" concept |
| `set` | The "Sets" concept |
| `superset` | The "Supersets" concept — the canonical superset of all supersets |
| `JSONSchema` | The "JSON Schemas" concept |
| `property` | The "Properties" concept |

### Relationship Type UUIDs (`relationshipTypeUUIDs`)

These identify the canonical DList items that define relationship types. Changes **require a restart**.

| Key | Description |
|-----|-------------|
| `CLASS_THREAD_INITIATION` | ListHeader → Superset |
| `CLASS_THREAD_PROPAGATION` | Superset/Set → Superset/Set |
| `CLASS_THREAD_TERMINATION` | Superset/Set → Element |
| `IS_A_PROPERTY_OF` | Property → Primary Property (top-level) or Property → Property (nested); the Primary Property's own edge goes to the JSONSchema |
| `IS_THE_JSON_SCHEMA_FOR` | JSONSchema → ListHeader |
| `ENUMERATES` | Superset → Property (horizontal integration) |

## graperank.conf

Owner-side GrapeRank tunables live at `/etc/graperank.conf` (created from `config/graperank.conf.template` on first install, persisted via the `tapestry-data` Docker volume so edits survive container rebuilds). Customer-side equivalents live at `customers/<name>/preferences/graperank.conf` (created from `customers/default/preferences/graperank.conf` per-customer).

Sourced by shell scripts directly (`source /etc/graperank.conf`) and by Node code via `getConfigFromFile`. After editing, restart the brainstorm process to reload values that are read at module init (e.g., the legacy `cypherQueries.js` listings).

### GrapeRank algorithm parameters

`RIGOR`, `ATTENUATION_FACTOR`, `FOLLOW_RATING`, `FOLLOW_CONFIDENCE`, `MUTE_RATING`, `MUTE_CONFIDENCE`, `REPORT_RATING`, `REPORT_CONFIDENCE`, `FOLLOW_CONFIDENCE_OF_OBSERVER` — see [BIBLE.md §13 "GrapeRank"](../BIBLE.md) for definitions and tuning guidance.

### Verified-rater influence cutoffs

| Key | Default | Used by |
|-----|---------|---------|
| `VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF` | `0.05` | Owner-side `calculateVerifiedFollowerCounts.sh` (writes `n.verifiedFollowerCount` on `NostrUser`); legacy `verifiedFollows`/`verifiedFollowers` listings via `src/api/grapevineInteractions/queries/cypherQueries.js`. |
| `VERIFIED_MUTERS_INFLUENCE_CUTOFF` | `0.05` | Owner-side `calculateVerifiedMuterCounts.sh`; legacy `verifiedMuters` listing. |
| `VERIFIED_REPORTERS_INFLUENCE_CUTOFF` | `0.05` | Owner-side `calculateVerifiedReporterCounts.sh`; legacy `verifiedReporters` listing. |

These were unified at `0.05` during the [PREFERENCES_AUDIT §6.2 consolidation](./PREFERENCES_AUDIT.md). Customer-side equivalents in `customers/<name>/preferences/graperank.conf` default to `0.01` (more inclusive). The two planes are intentionally separate; merging them is the open §6.3 question in the audit.

Existing `verifiedFollowerCount` properties in Neo4j carry the value computed at the last batch run. Changing the cutoff in `/etc/graperank.conf` doesn't update the stored values until the next time the script runs.

## Router Presets

The strfry-router daemon syncs configurable streams of nostr events between this instance's local strfry and other relays. Streams are managed via two files plus a UI tab:

| File | Role |
|------|------|
| `setup/router-presets.json` | Shipped preset definitions (in-repo, read-only). Each entry has `name`, `description`, `dir` (`down` \| `up` \| `both`), `filter`, `urls`, optional plugin paths, and `defaultEnabled`. |
| `/var/lib/brainstorm/router-state.json` | Per-instance enabled/disabled state for each stream (on the `tapestry-data` Docker volume — persists across container rebuilds). |
| `/etc/strfry-router-tapestry.config` | Generated config consumed by the strfry-router daemon. Rewritten from `router-state.json` on every save, toggle, restore-defaults, restart and startup, after the checks below. |
| `/var/lib/brainstorm/negentropy-presets.json` | Saved negentropy-sync presets from the Negentropy Sync tab, with each preset's on/off switch and last run (on the `tapestry-data` volume). Not read by strfry-router: the switched-on presets are synced by the **Sync Negentropy Presets** scheduled task (ADR relay-stream-gaps/0003). Override the path with `NEGENTROPY_PRESETS_PATH`. |

The Router Management tab at `/tapestry/settings/relays` is the UI: it shows configured streams from `router-state.json`, and a **📋 Presets** button reveals additional presets from `router-presets.json` that haven't been added yet. Clicking "+ Add" on a preset inserts it into the operator's state with `enabled` matching its `defaultEnabled`; toggling enabled/disabled, saving streams and Restore Defaults rewrite the daemon config in place and `strfry-router` reloads it, reconnecting only the streams that changed. The router is restarted only by the **🔄 Restart** button, or as a fallback when it isn't running, logs no reload within 3 s, or must restart to put the previous streams back after a rejected change (the response then says so); a change strfry rejects is rolled back and reported (ADR relay-stream-gaps/0001).

### Checks on router values

Every path that writes `/etc/strfry-router-tapestry.config` applies the same checks to each enabled stream (`src/api/strfry/routerConfig.js`):

- **Plugins** (`pluginDown`, `pluginUp`): empty, or an absolute path to an existing regular `.js` file with a plain name directly in `/usr/local/lib/strfry/plugins`, after symlinks are resolved. The **📋 plugin list** (`GET /api/strfry/router-plugins`) offers only files that pass.
- **Relay URLs**: `ws://` or `wss://` with a host and no quotes, whitespace or control characters. Loopback, private, link-local and docker-service hosts (for example `ws://127.0.0.1:7777`) are accepted on purpose: only the owner, an admin or a local caller can set them.
- **Name and direction**: letters, digits and underscores; `down`, `up` or `both`.

Where a value fails:

| Where it comes from | What happens |
|---|---|
| Saving streams (`POST /api/strfry/router-config`) | Refused with 400. Nothing is written and the router is not restarted. |
| Saved state (`router-state.json`), when the config is rebuilt on toggle, restore-defaults, restart or startup | That stream is left out of the config, as if disabled, and the server log names it and the reason (`[router] Leaving stream …`). The toggle/restart/restore response lists it under `skipped`. The other streams are written and applied as usual: on a toggle or restore-defaults by an in-place reload (a restart only as a fallback), on restart by the restart, and at startup by the router loading the file. `router-state.json` is not rewritten, so the stream still shows as saved until you fix or re-save it. |
| Presets (`setup/router-presets.json`) | The preset is ignored with a warning (`[router] Ignoring preset …`): it is not listed, restored or seeded on first boot. |

A router restart (`POST /api/strfry/router-restart`) rebuilds the config from saved state before restarting.

### Auditing saved plugin paths

Streams saved before the plugin checks existed (PR #776, 2026-09-28) may hold a plugin path the checks would now refuse. Since this change such a stream is left out of the router config automatically, but it is worth confirming what each instance has saved.

The file is `/var/lib/brainstorm/router-state.json` inside the `tapestry` container (on the `tapestry-data` volume). This lists every `pluginDown` / `pluginUp` value and marks each one `ok` or `REVIEW`. `REVIEW` means it is not an existing plain `.js` file directly in `/usr/local/lib/strfry/plugins` after symlinks are resolved:

```bash
docker exec tapestry node -e 'const fs=require("fs"),p=require("path"),D="/usr/local/lib/strfry/plugins";let n=0;for(const s of JSON.parse(fs.readFileSync("/var/lib/brainstorm/router-state.json","utf8")).streams||[])for(const f of["pluginDown","pluginUp"]){const v=s[f];if(!v)continue;n++;let ok=false;try{const r=fs.realpathSync(v);ok=p.isAbsolute(v)&&p.dirname(p.resolve(v))===D&&p.dirname(r)===fs.realpathSync(D)&&/^[A-Za-z0-9._-]+\.js$/.test(p.basename(v))&&fs.statSync(r).isFile()}catch{}console.log(ok?"ok    ":"REVIEW",s.name,f,JSON.stringify(v),s.enabled===false?"(disabled)":"")}console.log(n+" plugin value(s) checked")'
```

An instance whose streams use no plugin prints only `0 plugin value(s) checked`. For a `REVIEW` line:

1. Keep a copy first: `docker cp tapestry:/var/lib/brainstorm/router-state.json ./router-state.$(date +%F).json`.
2. If you recognise the plugin, install it into `/usr/local/lib/strfry/plugins` (a regular file, not a symlink to elsewhere) and re-save the stream in **Settings → Relays**, choosing it from the plugin list.
3. Otherwise, edit the stream in **Settings → Relays**, set its plugin to none (or remove the stream), and save.
4. If you don't know where the value came from, leave the stream disabled, keep the copy of the file (and of whatever the path names), and raise it with the maintainers as `SECURITY.md` describes.

### Adding a new preset

1. Append an entry to `setup/router-presets.json` following the existing shape. Use `defaultEnabled: false` unless there's a clear reason an arriving operator should start syncing immediately. The entry must pass the checks above, or it is ignored with a warning; `test/strfry-router-saved-state.test.js` (R1) fails if a shipped preset would be dropped.
2. Deploy. Operators discover the new preset via the **📋 Presets** button → "+ Add". This is the established pattern — see commit `bb4c83e7` for an example of two presets added this way.
3. If documenting customer-facing impact, note that the preset is opt-in: existing instances won't start syncing the new kind(s) until an operator clicks Add and enables it.

### Negentropy preset system (future work)

The Negentropy Sync tab on the same page uses a hardcoded `KIND_PRESETS` array in `ui/src/pages/settings/RelaySettings.jsx`. Adding a kind is currently a code change (append one row). A future story ([engineering-team/stories/3-router-presets-auto-appear-in-streams.md](../engineering-team/stories/3-router-presets-auto-appear-in-streams.md) tracks a related router-preset UX improvement; a separate story will define a parallel **Negentropy preset system** mirroring how router presets work today — JSON-defined, opt-in, with the same Presets popup pattern). Until then, treat each Negentropy kind addition as a small one-line UI change.

## Scheduled Tasks

The **Scheduled Tasks** tab on `/tapestry/settings/relays` lets operators enable recurring background tasks with an enable toggle and a "Run every __ days, __ hours" interval (minimum 1 hour). Per-task config persists in `/var/lib/brainstorm/scheduled-tasks.json` and is restored on container restart. Each task fires independently in-process via `setInterval`, posting to `/api/run-task?taskName=<taskId>`.

Currently shipped tasks:

| Task ID | Title | What it does |
|---|---|---|
| `updateAllScoresForOwner` | Update All Scores for Owner | Runs the full owner-scoped WoT pipeline (`updateAllScoresForOwner.sh`): GrapeRank, PageRank, follower/muter/reporter counts, kind 30382 publishing, and Meilisearch score load. |
| `refreshSearchIndex` | Refresh Meilisearch profiles & House PoV scores | Refreshes kind-0 profile data in Meilisearch (always), then — if House PoV is configured — syncs House's kind 10040 (Treasure Map) and kind 30382 (Trusted Assertions) from House's NIP-85 relay and loads House's WoT scores into Meilisearch under `wot_*_<houseSuffix>` fields. |

### Dependencies for `refreshSearchIndex`

The score-refresh half of `refreshSearchIndex` depends on two things being configured:

1. **House PoV** — set the House `povPubkey` + `delegatedPubkey` + `nip85Relay` at **Home > My Grapevine > Search Preferences** (`PUT /api/grapevine/preferences`). If `povPubkey` or `delegatedPubkey` is unset when the task fires, the orchestrator emits a `WARN` event (`houseUnconfigured: true`), skips the score-load step, and exits 0 — the profile-resync half still completes successfully. A banner in the new card surfaces this state to the operator with a link to Search Preferences.
2. **`treasureMaps` router preset** (recommended) — see "Router presets" above. When enabled, this keeps kind 10040 events continuously fresh in local strfry via bidirectional sync with popular relays. The `refreshSearchIndex` task also runs a *defensive* one-shot 10040 sync per fire (filtered to House's pubkey on House's `nip85Relay`), so the preset is not strictly required — but having it enabled keeps the local 10040 corpus broad rather than House-only.

### Adding a new scheduled task

The scheduler module (`src/api/scheduled-tasks/index.js`) is keyed by `taskId`. To add a third task:

1. Append an entry to `DEFAULTS` in `src/api/scheduled-tasks/index.js` with `{ enabled: false, intervalHours: 24, intervalDays: 0 }`.
2. Add a matching entry in `src/manage/taskQueue/taskRegistry.json` (`tasks.<taskId>`) pointing at the orchestrator script that will run when the timer fires.
3. Add a `<ScheduledTaskCard taskId="..." title="..." hint="..." />` row inside `ScheduledTasksPanel` in `ui/src/pages/settings/RelaySettings.jsx`.

No changes to the API routes or persistence layer are needed — they already route by `taskId`.

## Settings API

All endpoints require **Owner** authentication (NIP-07 login).

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/settings` | Returns merged settings, defaults, and overrides |
| `GET` | `/api/settings/defaults` | Returns only shipped defaults |
| `GET` | `/api/settings/overrides` | Returns only user overrides |
| `PUT` | `/api/settings` | Update overrides (deep merge with existing). Body: JSON object. |
| `DELETE` | `/api/settings/:keyPath` | Reset a specific key to default. e.g., `DELETE /api/settings/aRelays.aProfileRelays` |

The `PUT` response includes a `needsRestart` flag when the change affects concept UUIDs or system parameters.

## brainstorm.conf

The main server config file at `/etc/brainstorm.conf` inside Docker. This is generated at container build time and contains:

- File paths for all services
- Neo4j connection details
- Relay configurations (legacy format, being migrated to settings system)
- Owner pubkey
- The Second Brain Assistant (SBA)'s pubkey (`BRAINSTORM_RELAY_PUBKEY`); its private key is in SecureKeyStorage, not here (BIBLE §14)
- Session secret

> **Note:** `brainstorm.conf` is the legacy configuration format. The two-layer settings system (`defaults.json` + `settings.json`) is the new standard for user-facing configuration. Over time, more settings will migrate from `brainstorm.conf` to the settings system.
