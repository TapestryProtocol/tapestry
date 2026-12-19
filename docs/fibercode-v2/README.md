# The app on firmware v2, in a stand-up of its own

`docker-compose.fiber.yml` runs the app on firmware v2, with the check wire refusing any write that breaks a firmware rule. It shares no container, volume, network or port with another Tapestry on the machine: everything is named `tapestry-fiber`, and its ports are bound to 127.0.0.1.

| What | Address |
|---|---|
| The Explorer | http://127.0.0.1:17778/explorer |
| The same, through nginx | http://127.0.0.1:18877 |
| Neo4j browser | http://127.0.0.1:17474 |
| Neo4j bolt | 127.0.0.1:17687 |

## The firmware

Two files in `src/firmware/v2/`, copied unedited from github.com/vcavallo/fibercode `59653de`:

| File | Nodes | Links | What it holds |
|---|---|---|---|
| `firmware-slim.warp` | 44 | 79 | What the rules R1 to R11 need, and the rules |
| `brainstorm.weft` | 122 | 248 | The rest the app uses: nostr, tags, follows, graphs, lists, JSON types |

A warp node's tapestryKey is its number, `99004`. A weft node's is the weft's name and its number, `brainstorm#100000`; in an address its `#` is written `%23`.

## First start

`.env.fiber` (ignored by git) holds `OWNER_PUBKEY`, `NEO4J_PASSWORD`, and for the browser test `ADMIN_PUBKEYS` and `FIBER_TEST_SECRET`, a throwaway key pair. Never put a real secret key in it.

```
docker compose -f docker-compose.fiber.yml --env-file .env.fiber up -d --build
docker exec tapestry-fiber bash -c 'cd /usr/local/lib/node_modules/brainstorm && npm ci && cd ui && npm ci && npm run build'
docker exec tapestry-fiber tapestry lifecycle seed-warp
```

The seed answers with each file's sha256, 166 nodes, 327 links and `tight: true`. Neo4j takes about a minute to start; until then the seed answers `graph-unavailable`, and you run it again. Once seeded, it refuses to run twice: it writes into an empty graph only. Changes need a sign-in as the owner or an admin.

## Stop, start, wipe

```
docker compose -f docker-compose.fiber.yml --env-file .env.fiber stop
docker compose -f docker-compose.fiber.yml --env-file .env.fiber start
docker compose -f docker-compose.fiber.yml --env-file .env.fiber down -v
```

To empty the graph alone and seed it again, keeping the assistant key:

```
docker compose -f docker-compose.fiber.yml --env-file .env.fiber down
docker volume rm tapestry-fiber-neo4j
docker compose -f docker-compose.fiber.yml --env-file .env.fiber up -d
docker exec tapestry-fiber tapestry lifecycle seed-warp
```

`down -v` deletes this stand-up's graph and its assistant key. After it, go through "First start" again.

The container's boot script updates a version in `setup/nostr/node_project/` through the bind mount. Don't commit that: `git checkout -- setup/nostr/node_project`.

## Checking it

```
docker exec tapestry-fiber tapestry rules check-wire
docker exec tapestry-fiber tapestry lifecycle export-warp
```

The first lists every broken end in the graph, which the Explorer shows under Findings. The second writes the firmware back as its two files; `same: true` means each hash is the seeded file's.

Tests: `node test/operations/firmware-v2.test.js` needs no stand-up. The other two write to this stand-up, so run them in this order on a freshly seeded one:

```
docker exec -i tapestry-fiber node - < test/fiber/api.e2e.js
node test/fiber/ui.e2e.js
```

## Settings

- `TAPESTRY_FIRMWARE=v2`: the app reads its firmware from the seeded files' nodes. Without it, everything is as on v1.
- `CHECK_WIRE`: `enforce`, `report` or `off`. Not set, it is `enforce` on v2 and `report` on v1.
- `FIBER_DEMO=on`, which only `docker-compose.fiber.yml` sets: the owner's Findings page gets the panel "Try a bad write". DEMO.md says what it does, and gives the same as curl commands.

## What doesn't work on v2 yet

- Moving a v1 graph to v2. Seeding needs an empty graph.
- The second checks: SHACL and values.
- Writes that don't go through `src/operations/write.js` (imports, the older routes, the relay stream, raw Cypher) aren't refused. What they break shows under Findings.
- The `brainstorm` weft's nodes are protected as the warp's are: the app refuses to change or delete them.
- The Findings page's words stand in `src/lib/explorerWords.js` as `FINDINGS`; the design words file has no row for them yet.
- One weft is built in. Another needs a line in `src/firmware/v2/fibercode.js` and an empty graph.
- Firmware's own concepts have a header, a superset and a JSON schema, and not the five other core nodes the app gives a concept. Their Properties tab is empty. Concepts made in the app have all eight. The app refuses to add a property to a firmware concept, as it does on v1.
- The addresses, labels and JSON bodies of firmware's nodes are made by `src/firmware/v2/target.js`; the files hold none.
- `ENUMERATES` links in the files say which concept, not which field, so they don't limit a field's values.
- `graph adopt` draws `SOURCED_FROM` links, a type v2 doesn't declare. Declare it as a relationship type first.
- `FOLLOWS`, `MUTES` and `REPORTS` links aren't judged, though the weft declares them: there can be millions.

## Screens

`screens/`: the concepts table, Findings with nothing broken, a refused delete, and Findings with two broken ends. `5` to `8` are the demo's: the panel, a refused try, Findings after the break, and after the repair.
