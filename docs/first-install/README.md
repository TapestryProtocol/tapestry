# The first install, step by step

A new instance starts with nothing in Neo4j. While it is blank, `/explorer` opens the Set up page (`/explorer/setup`), where the owner installs one step at a time:

| Step | What it writes | Nodes now |
|---|---|---|
| Firmware | The `.warp`: the kernel and the rules | 44 |
| Foundation | The bottom wefts, in order: meaning, json, nostr, wot, neo4j, app, Stem | 1,547 |
| Knowledge packs | Optional wefts, one button each; Dogs is the only one so far | 11 |

"Open the Explorer" shows once the foundation is in. The names and all other words of the page are in `SETUP` in `src/lib/explorerWords.js`; a pack with no entry there shows its weft's name.

One button for all of it, or running it by itself on a first start, isn't built. Both would send the same three steps.

## Where the files come from

Three environment variables, read by the server. No answer or error holds an address; a failed download logs it on the server only.

```
TAPESTRY_SETUP_WARP=https://host/firmware-slim.warp
TAPESTRY_SETUP_WEFTS=meaning=https://host/meaning.weft,json=https://host/json.weft,nostr=https://host/nostr.weft,wot=https://host/wot.weft,neo4j=https://host/neo4j.weft,app=https://host/app.weft,stem=https://host/stem.weft
TAPESTRY_SETUP_PACKS=dogs=https://host/dogs.weft
```

- Each weft is `name=address`. The name is the one in the file's second line, and another name in the file is refused.
- `TAPESTRY_SETUP_WEFTS` is in the order to load, each after those it sits on. The foundation is one button however many files it is: for one combined file, give one entry.
- A foundation of several files that leaves out one of the six wefts the app carries is installed all the same, and the server's log names what is missing: a graph may do without some.
- meaning, nostr and app from before json, wot and neo4j were split off them also say version 1. They are refused, by the numbers that moved. So are json, wot and neo4j in a graph that holds such a draft: start over there.
- Wefts can be replaced on the host at any time. The warp can't: the app is built for one warp, by its sha256 in `src/firmware/v2/fibercode.js`, and refuses another.
- A weft that is loaded isn't loaded again, also when its hosted file is newer. To take new files, start over from an empty graph, or load the new version on the Wefts tab.

## Trying it

It needs Docker, and a browser with a nostr sign-in extension. `docker-compose.setup.yml` is a stand-up of its own, `tapestry-setup`, that shares nothing with another Tapestry on the machine. Start it with your own public key, as the owner, who alone may install:

```
scripts/setup-start.sh npub1…
```

The first build compiles strfry and downloads Neo4j, so it takes a while. When the script says "Ready", open http://127.0.0.1:17779/explorer, sign in, and press each step's Install.

Start over, from an empty graph, as often as you like:

```
scripts/setup-start-over.sh
```

After a `git pull`, run `scripts/setup-start.sh` again, with no key: it builds the new code and keeps the graph. To remove all of it:

```
docker compose -f docker-compose.setup.yml --env-file .env.setup down -v
```

The files come from `tmp-setup-files/` for now, copies of fibercode's. That folder goes once they are hosted. `.env.setup`, which git ignores, holds the owner's public key and a made-up database password.

From a shell, the same steps:

```
docker exec tapestry-setup curl -s http://127.0.0.1:7778/api/tapestry/lifecycle/setup-status
docker exec tapestry-setup curl -s -X POST -H 'Content-Type: application/json' -d '{"step":"firmware"}' http://127.0.0.1:7778/api/tapestry/lifecycle/install-setup
```

## Checking it

On an empty graph, with `SETUP_TEST_SECRET` in `.env.setup` the secret of a throwaway key that is `OWNER_PUBKEY`:

```
node test/fiber/setup.ui.e2e.js
```

It stops and starts the file host, opens the page again halfway, checks that no answer holds an address, and that the whole graph is tight at the end. `screens/` holds its pictures.
