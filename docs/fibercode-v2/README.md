# The app on firmware v2, in a stand-up of its own

`docker-compose.fiber.yml` runs the app on firmware v2, with the check wire refusing any write that breaks a firmware rule. It shares no container, volume, network or port with another Tapestry on the machine: everything is named `tapestry-fiber`, and its ports are bound to 127.0.0.1.

| What | Address |
|---|---|
| The Explorer | http://127.0.0.1:17778/explorer |
| The same, through nginx | http://127.0.0.1:18877 |
| Neo4j browser | http://127.0.0.1:17474 |
| Neo4j bolt | 127.0.0.1:17687 |

## The firmware

Only the warp is firmware, and only its nodes are locked. The six strata are wefts that ship with the app, for other wefts to sit on. The files are copied unedited from github.com/vcavallo/fibercode (the commits are in the README there) into `src/firmware/v2/fibercode/`:

| File | Nodes | Links | What it holds |
|---|---|---|---|
| `warps/firmware-slim.warp` | 44 | 79 | Firmware: what the rules R1 to R11 need, and the rules |
| `wefts/meaning.weft` | 17 | 39 | Stratum: relationships, lists, graphs, tapestries |
| `wefts/json.weft` | 13 | 20 | Stratum, on meaning: JSON types |
| `wefts/nostr.weft` | 49 | 99 | Stratum, on meaning: users, events, relays, tags |
| `wefts/wot.weft` | 4 | 4 | Stratum: follows, mutes, reports, trust cards |
| `wefts/neo4j.weft` | 5 | 11 | Stratum: Neo4j properties |
| `wefts/app.weft` | 34 | 75 | Stratum, on meaning: what the app keeps for itself |

A warp node's tapestryKey is its number, `99004`. A weft node's is the weft's name and its number, `nostr#200000`; in an address its `#` is written `%23`.

## Keys

A node's tapestryKey is its number. No node this app makes through its operations gets a random one.

| Key | What has it |
|---|---|
| `99004` | A warp node |
| `nostr#200000`, `dogs#100100` | A loaded weft's node |
| `local#10000000` | What is made here: a concept and its core nodes, elements, sets, properties, relationship types, imported nostr events |
| `tag#1`, `change#1`, `person#1`, `card#1`, `counter#1` | The app's own bookkeeping: tag nodes, change entries, people, trust cards and the counters. They are in no weft |

`local` is this instance's own weft. Everything made in the app goes into it, also when you make it inside a loaded tapestry, until there is a way to choose. It counts up from 10000000: block 100, the first that fibercode's `SPEC.md` keeps for a tapestry a tool starts. Blocks 1 to 99 are for named wefts. It holds 100,000 nodes. If you load a weft in that block before making anything here, `local` moves to the next free one; after the first node its block is fixed. A number is never used again, also after its node is deleted. The counters are `TapestryCounter` nodes in the graph.

## Wefts

A weft is a tapestry. The Explorer's Wefts tab (`/explorer/wefts`), and the older Tapestries page (`/tapestry/tapestries`), list the loaded ones, the strata and the warp, for the owner and admins. The owner can:

- **Load .weft**: choose a file and see what it would add, with the check wire's verdict on the whole graph. Nothing is saved until you press Load. A file that can't fit is refused with the reason: another warp, a stratum missing or too old, numbers already used, or a newer version that takes something out.
- **Export .weft** on `local`, under "Made here": what was made in the app, as a file. Each export with something new is the next version, and the app keeps it. The file names the wefts beneath it at the versions loaded here.
- **Export .weft** on a tapestry made here, under "Your tapestries" in the Explorer and on its row on the Tapestries page: the concepts it lists, with their sets, properties and elements, as a weft named by its slug. The numbers are the ones they have in `local`, so `local#10000000` here is `weft-test#10000000` where the file is loaded. Each export with something new is the next version. It says what it couldn't hold: links to things made here that the tapestry doesn't hold, and concepts another weft has.
- **Export .weft**, or **Export .warp**: the file as the graph holds it now. Nothing changed gives back the loaded file, byte for byte; links added here make it the next version. A weft that lost a node or a link here can't be exported, since a weft's versions only grow.

From a shell:

```
docker exec -i tapestry-fiber tapestry lifecycle load-weft --dryRun < test/fiber/wefts/dogs.weft
docker exec -i tapestry-fiber tapestry lifecycle load-weft < test/fiber/wefts/dogs.weft
docker exec tapestry-fiber tapestry lifecycle list-wefts
docker exec tapestry-fiber tapestry lifecycle export-local
docker exec tapestry-fiber tapestry lifecycle export-tapestry --tapestry 'local#700017'
```

A newer version of a loaded weft updates it in place: load it the same way, and look at its preview first. What you made, renamed or deleted stays as you left it, and a name or description you didn't touch takes the new version's (ADR 0006). A node the version retires stays too, marked, with everything that uses it (ADR 0005). Where its text file says one field takes a retired field's place, the values you gave the old one move to the new one, once; the preview lists each of them first (ADR 0011).

A weft can name a text file, which holds its descriptions and schemas. Load the two together: choose both files on the Wefts tab, or

```
cat dogs.weft dogs.text | docker exec -i tapestry-fiber tapestry lifecycle load-weft --dryRun
```

Each description goes onto its node. Each field's schema, and what each concept requires, become the concept's fields and its JSON schema: a new thing must fit it, and what was there before stays and is listed where it doesn't (ADR 0007). A thing's own values go under `fields`, such as `{"fields":{"age":4,"breed":{"node":500009}}}`, and are stored on it, a `node` as its `tapestry:` link (ADR 0009). The descriptions of links are kept with the weft, and nothing reads them yet. An export gives the text file back as it was loaded.

A file holds at most 5,000 nodes and 16 MiB. Links to a node of `local` are in `local`'s file, not in the other weft's.

A tapestry's file offered back to the graph that made it is refused as already present, since its nodes are here in `local`. A version of it changed elsewhere is refused too: it would make a second copy.

Two tapestries that hold the same concept each have it in their file. Loaded together elsewhere, those are two concepts, and if both files declare the same link type, the second is refused.

What `local.weft` and a tapestry's file can't hold:

- A concept's description and JSON schema, a field's, and other JSON such as a tapestry's list. The fields and the description of each thing are in the text file that comes with it: keep the two together, and load them together (ADR 0010).
- A value a text file can't say: a number that isn't whole, or a link to a node a graph with the file might not have. The export names each one.
- What you said of another weft's things. It stays in this graph.
- Links to a weft that shares its block with another beneath it. Dogs numbers its nodes in meaning's block, so no file can sit on both. The export leaves those links out and says how many, and leaves out a node whose only concept is in such a weft.
- Once a version is exported, a node or link of it deleted here makes the next export refuse, since a weft's versions only grow.

## First start

`.env.fiber` (ignored by git) holds `OWNER_PUBKEY`, `NEO4J_PASSWORD`, and for the browser test `ADMIN_PUBKEYS` and `FIBER_TEST_SECRET`, a throwaway key pair. Never put a real secret key in it.

```
docker compose -f docker-compose.fiber.yml --env-file .env.fiber up -d --build
docker exec tapestry-fiber bash -c 'cd /usr/local/lib/node_modules/brainstorm && npm ci && cd ui && npm ci && npm run build'
docker exec tapestry-fiber tapestry lifecycle seed-warp
```

The first build compiles strfry two jobs at a time, since each can take 2 GB of memory. `BUILD_JOBS=n` in front of the first command sets another number.

The seed answers with each file's sha256, 166 nodes, 327 links and `tight: true`. Neo4j takes about a minute to start; until then the seed answers `graph-unavailable`, and you run it again. Once seeded, it refuses to run twice: it writes into an empty graph only. Changes need a sign-in as the owner or an admin.

## Stop, start, wipe

```
docker compose -f docker-compose.fiber.yml --env-file .env.fiber stop
docker compose -f docker-compose.fiber.yml --env-file .env.fiber start
docker compose -f docker-compose.fiber.yml --env-file .env.fiber down -v
```

To empty the graph alone and seed it again, keeping the assistant key:

```
docker exec tapestry-fiber rm -rf /var/lib/brainstorm/tapestry-lmdb
docker compose -f docker-compose.fiber.yml --env-file .env.fiber down
docker volume rm tapestry-fiber-neo4j
docker compose -f docker-compose.fiber.yml --env-file .env.fiber up -d
docker exec tapestry-fiber tapestry lifecycle seed-warp
```

The first line empties the app's cache of nodes' JSON. It is kept by key, and after a wipe the numbers start again, so an old entry would be read for a new node.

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

The test of `local` runs on any seeded graph. It makes a teapot concept and leaves it. The second opens it in a browser:

```
docker exec -i tapestry-fiber node - < test/fiber/local.e2e.js
node test/fiber/local.ui.e2e.js
```

Two that add no node or link, on a stand-up with Dogs, Stem and the tapestry `weft-test` (the second may keep a version of it): signing in on the Tapestries page, and the Explorer's Wefts tab.

```
node test/fiber/signin.ui.e2e.js
node test/fiber/explorer-wefts.ui.e2e.js
```

## Settings

- `TAPESTRY_FIRMWARE=v2`: the app reads its firmware from the seeded files' nodes. Without it, everything is as on v1.
- `CHECK_WIRE`: `enforce`, `report` or `off`. Not set, it is `enforce` on v2 and `off` on v1. In `report` it never fails a write.
- `FIBER_DEMO=on`, which only `docker-compose.fiber.yml` sets: the owner's Findings page gets the panel "Try a bad write". DEMO.md says what it does, and gives the same as curl commands.

## What doesn't work on v2 yet

- Moving a v1 graph to v2. Seeding needs an empty graph.
- The second checks: SHACL and values.
- Writes that don't go through `src/operations/write.js` (imports, the older routes, the relay stream, raw Cypher) aren't refused. What they break shows under Findings.
- Nothing but the check wire guards a weft's nodes, the strata's among them. Deleting one the app uses itself, such as `properties set` in `app`, can break making a concept, and the same version can't be loaded again to bring it back.
- A tapestry's description, and its own node, aren't in its `.weft`. Where the file is loaded it is listed among the wefts, and isn't an element of the concept tapestry.
- The trust pipeline's shell scripts and APOC files (follows, mutes, reports, score cards) still give the people and cards they make random UUIDs. They don't run on this stand-up, and must not run on any v2 graph until they give numbered keys (`person#1`, `card#1`) as the app's own writes do.
- The Findings page's words stand in `src/lib/explorerWords.js` as `FINDINGS`; the design words file has no row for them yet.
- The Health Audit asks a file's concept for its header, superset and JSON schema alone, and takes the JSON schema as the top of its property tree.
- A loaded weft can't be unloaded.
- The warp's and the wefts' concepts have a header, a superset and a JSON schema, and not the five other core nodes the app gives a concept. Concepts made in the app have all eight. A field whose file gives it no schema is listed, and limits nothing.
- The addresses, labels and JSON bodies of firmware's nodes are made by `src/firmware/v2/target.js`; the files hold none.
- A list whose values come from a concept is filled in the Explorer's forms by choosing elements one after another; they keep the order they were chosen in, and can be moved up or removed.
- `graph adopt` draws `SOURCED_FROM` links, a type v2 doesn't declare. Declare it as a relationship type first.
- `FOLLOWS`, `MUTES` and `REPORTS` links aren't judged, though the weft declares them: there can be millions.

## Screens

`screens/`: the concepts table, Findings with nothing broken, a refused delete, and Findings with two broken ends. `5` to `8` are the demo's: the panel, a refused try, Findings after the break, and after the repair. `10` is a weft with broken ends, and `12` a refusal.
