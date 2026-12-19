# The app on firmware v2, in a stand-up of its own

`docker-compose.fiber.yml` runs the app on firmware v2, with the check wire refusing any write that breaks a firmware rule. It shares no container, volume, network or port with another Tapestry on the machine: everything is named `tapestry-fiber`, and its ports are bound to 127.0.0.1.

| What | Address |
|---|---|
| The Explorer | http://127.0.0.1:17778/explorer |
| The same, through nginx | http://127.0.0.1:18877 |
| Neo4j browser | http://127.0.0.1:17474 |
| Neo4j bolt | 127.0.0.1:17687 |

## The firmware

Only the warp is firmware, and only its nodes are locked. The three strata are wefts that ship with the app, for other wefts to sit on. The four files are copied unedited from github.com/vcavallo/fibercode `6484fcb` into `src/firmware/v2/fibercode/`:

| File | Nodes | Links | What it holds |
|---|---|---|---|
| `warps/firmware-slim.warp` | 44 | 79 | Firmware: what the rules R1 to R11 need, and the rules |
| `wefts/meaning.weft` | 30 | 59 | Stratum: JSON types, lists, graphs, tapestries |
| `wefts/nostr.weft` | 53 | 103 | Stratum, on meaning: nostr, tags, follows |
| `wefts/app.weft` | 39 | 86 | Stratum, on meaning and nostr: what the app keeps for itself |

A warp node's tapestryKey is its number, `99004`. A weft node's is the weft's name and its number, `nostr#200000`; in an address its `#` is written `%23`.

## Wefts

A weft is a tapestry. The Tapestries page (`/tapestry/tapestries`) lists the loaded ones, the strata and the warp, for the owner and admins. The owner can:

- **Load .weft**: choose a file and see what it would add, with the check wire's verdict on the whole graph. Nothing is saved until you press Load. A file that can't fit is refused with the reason: another warp, a stratum missing or too old, numbers already used, or a newer version that takes something out.
- **Export .weft**, or **Export .warp**: the file as the graph holds it now. Nothing changed gives back the loaded file, byte for byte; links added here make it the next version. A weft that lost a node or a link here can't be exported, since a weft's versions only grow.

From a shell:

```
docker exec -i tapestry-fiber tapestry lifecycle load-weft --dryRun < test/fiber/wefts/dogs.weft
docker exec -i tapestry-fiber tapestry lifecycle load-weft < test/fiber/wefts/dogs.weft
docker exec tapestry-fiber tapestry lifecycle list-wefts
```

A file holds at most 5,000 nodes and 16 MiB. Nodes made in the app have no number, so they are in no weft, and an export leaves out links to them.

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

The first lists every broken end in the graph, which the Explorer shows under Findings. The second writes the warp and each loaded weft back as files; `same: true` means each hash is the seeded file's.

Tests: `node test/operations/firmware-v2.test.js` needs no stand-up. The others write to this stand-up. Run the first three in this order on a freshly seeded one:

```
docker exec -i tapestry-fiber node - < test/fiber/api.e2e.js
node test/fiber/demo.e2e.js
node test/fiber/ui.e2e.js
```

The wefts' test needs a fresh seed of its own, and leaves Dogs and Stem loaded:

```
STEM=<fibercode>/wefts/stem/stem-0.4.0.weft node test/fiber/wefts.e2e.js
```

## Settings

- `TAPESTRY_FIRMWARE=v2`: the app reads its firmware from the seeded files' nodes. Without it, everything is as on v1.
- `CHECK_WIRE`: `enforce`, `report` or `off`. Not set, it is `enforce` on v2 and `report` on v1.
- `FIBER_DEMO=on`, which only `docker-compose.fiber.yml` sets: the owner's Findings page gets the panel "Try a bad write". DEMO.md says what it does, and gives the same as curl commands.

## What doesn't work on v2 yet

- Moving a v1 graph to v2. Seeding needs an empty graph.
- The second checks: SHACL and values.
- Writes that don't go through `src/operations/write.js` (imports, the older routes, the relay stream, raw Cypher) aren't refused. What they break shows under Findings.
- Nothing but the check wire guards a weft's nodes, the strata's among them. Deleting one the app uses itself, such as `properties set` in `app`, can break making a concept, and the same version can't be loaded again to bring it back.
- A tapestry made in the app, rather than loaded, has no `.weft` export yet. It keeps the older Export to file, marked deprecated.
- The Findings page's words stand in `src/lib/explorerWords.js` as `FINDINGS`; the design words file has no row for them yet.
- A loaded weft can't be unloaded.
- The warp's and the wefts' concepts have a header, a superset and a JSON schema, and not the five other core nodes the app gives a concept. Their Properties tab is empty. Concepts made in the app have all eight. The app refuses to add a property to one, since it has no primary property.
- The addresses, labels and JSON bodies of firmware's nodes are made by `src/firmware/v2/target.js`; the files hold none.
- `ENUMERATES` links in the files say which concept, not which field, so they don't limit a field's values.
- `graph adopt` draws `SOURCED_FROM` links, a type v2 doesn't declare. Declare it as a relationship type first.
- `FOLLOWS`, `MUTES` and `REPORTS` links aren't judged, though the weft declares them: there can be millions.

## Screens

`screens/`: the concepts table, Findings with nothing broken, a refused delete, and Findings with two broken ends. `5` to `8` are the demo's: the panel, a refused try, Findings after the break, and after the repair. `9` to `13` are the wefts': Stem's preview, a weft with broken ends, the Tapestries page with Stem loaded, a refusal, and Findings with the loaded wefts.
