# Production's Tapestry LMDB holds no Tapestry JSON, so the Explorer's word pages there show no fields from it

**Id:** 2026-12-12-production-lmdb-holds-no-tapestry-json
**Type:** bug
**Opened:** 2026-12-12 (closing OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label`, after production's `tapestry-keys` run)
**Status:** OPEN
**Done:** —

**What was seen.** Once all of production's list items carried `TapestryNode`, their word pages opened in the Explorer. Rover's and "JSON Schema"'s pages each show Tier 1, marked Fails: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on 22 Nov 2026." (RS5). Story tapestry-explorer-read #6 found the same on production for the concept header of dog. Staging's store does hold Tapestry JSON: story 6's check there read Rover's fields at TL1 (slug "rover", breed "goldenRetriever", name "Rover"), from dog.

**How wide.** Production's `lifecycle status` on 2026-12-12 has this cache part, both before and after the run: 3,621 nodes, all with a tapestryKey, 0 cached and 3,621 not cached. That part counts the nodes with an address (a `uuid` or an `id`): production's 516 events and 3,105 tags, which include every node the derivers build. None of them has an entry in the store.

**Why the 22 Nov entries are gone.** This is traced already.
- Until story tapestry-lmdb-protocol #5, the store lived at `/root/.tapestry/lmdb`, which no volume held, so each recreate of the container emptied it (OPERATIONS.md §16; BIBLE §29).
- That story read production's store as empty on 2026-12-08.
- Its promotion, TapestryProtocol/tapestry#277 on 2026-12-09, moved the store onto the data volume. Production's smoke test then found 3,621 keyed nodes and an empty store.
- On 2026-12-12 the `tapestry` command, run in the container, opened the store at `/var/lib/brainstorm/tapestry-lmdb`. That is the volume path OPERATIONS.md §16 gives for the store, so it now survives a deploy. Nothing has built into it since.
- The backup taken on 2026-12-12 (`20261212T210958Z-5344d3b3`) holds that empty store, so it can't bring the entries back.

**Fix shape, the owner's call.** The words get built on production: from the Dashboard, by a derive-all, or by a firmware install's Pass 3. That is a write on production, so it needs the owner's yes. The store holds only copies the graph can rebuild, so building it loses nothing.

**Pointer:** the main checkout's `tmp/production-tapestry-keys/` (`precheck.log` and `status-after.txt`, each with its cache part); story `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md` ("It shows", and "On staging and production (2026-12-09)"); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
