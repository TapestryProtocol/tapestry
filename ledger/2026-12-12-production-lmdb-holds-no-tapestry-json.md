# Production's Tapestry LMDB holds no Tapestry JSON, so the Explorer's word pages there show no fields from it

**Id:** 2026-12-12-production-lmdb-holds-no-tapestry-json
**Type:** bug
**Opened:** 2026-12-12 (closing OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label`, after production's `tapestry-keys` run)
**Status:** DONE
**Done:** 2026-12-12. On the owner's yes, production's store was built by a derive-all of the seven labels with derivers, from 22:04:20 to 22:05:05 UTC. It now holds 516 words' Tapestry JSON, and Rover's word page shows dog's fields at Tier 2.

**What was seen.** Once all of production's list items carried `TapestryNode`, their word pages opened in the Explorer. Rover's and "JSON Schema"'s pages each show Tier 1, marked Fails: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on 22 Nov 2026." (RS5). Story tapestry-explorer-read #6 found the same on production for the concept header of dog. Staging's store does hold Tapestry JSON: story 6's check there read Rover's fields at TL1 (slug "rover", breed "goldenRetriever", name "Rover"), from dog.

**How wide.** Production's `lifecycle status` on 2026-12-12 has this cache part, both before and after the run: 3,621 nodes, all with a tapestryKey, 0 cached and 3,621 not cached. That part counts the nodes with an address (a `uuid` or an `id`): production's 516 events and 3,105 tags, which include every node the derivers build. None of them has an entry in the store.

**Why the 22 Nov entries are gone.** This is traced already.
- Until story tapestry-lmdb-protocol #5, the store lived at `/root/.tapestry/lmdb`, which no volume held, so each recreate of the container emptied it (OPERATIONS.md §16; BIBLE §29).
- That story read production's store as empty on 2026-12-08.
- Its promotion, TapestryProtocol/tapestry#277 on 2026-12-09, moved the store onto the data volume. Production's smoke test then found 3,621 keyed nodes and an empty store.
- On 2026-12-12 the `tapestry` command, run in the container, opened the store at `/var/lib/brainstorm/tapestry-lmdb`. That is the volume path OPERATIONS.md §16 gives for the store, so it now survives a deploy. Nothing has built into it since.
- The backup taken on 2026-12-12 (`20261212T210958Z-5344d3b3`) holds that empty store, so it can't bring the entries back.

**Fix shape, the owner's call.** The words get built on production: from the Dashboard, by a derive-all, or by a firmware install's Pass 3. That is a write on production, so it needs the owner's yes. The store holds only copies the graph can rebuild, so building it loses nothing.

**Resolved (2026-12-12).** The derive-all was chosen. All three ways run the same code, `deriveAll` in `src/lib/tapestry-derive.js`, once for each label.
- **A firmware install's Pass 3** runs it only after Passes 1 and 2 and the community references, which sign and publish firmware's concepts again. That is far more writing on production than the store needs.
- **The Dashboard's Derive All** sends the seven calls from a browser, through nginx. Its card shows only once `GET /api/tapestry-key/status` answers. On 2026-12-12 nginx answered that read on production with a 504 at 60 s, and in 14 s when it was asked again. If one of the seven calls is cut off that way, the Dashboard stops its loop, and the labels after it don't run.
- **So the seven calls ran inside the container,** over the trusted loopback, with no browser and no nginx: `POST /api/tapestry-key/derive-all/<label>`, in Pass 3's order (ListItem, ListHeader, ConceptHeader, JSONSchema, Property, Set, Superset), started with `docker exec -d` and logging to a file on the data volume.

*What it writes:* each node's Tapestry JSON into the store (`rebuiltFrom: derive:<label>`), and `tapestryJsonUpdatedAt` on the node. Nothing else in the graph changes. Each word's JSON comes from the graph: all 455 of production's `json` tags are inline and none is offloaded (`GET /api/tapestry-key/offload-status`). So no backup was taken first. Backup `20261212T210958Z-5344d3b3` holds the graph from before the run.

*Before the run,* read-only:
- deploy-safety answered safe at 22:03:59 UTC, no production deploy was running or queued, and no PR into main was open;
- merges into main were held from about 22:04 to 22:06 UTC, since deploy-safety doesn't see a derive job;
- the deployed commit was `2f8655749` (#424);
- the store at `/var/lib/brainstorm/tapestry-lmdb` (mode 0700) held an 8 KB `data.mdb`, made on 2026-12-09 at 05:39 UTC. The folder has outlived all 11 production deploys since then, so it is on the volume;
- derive-status read every label's nodes as derived, from the stamps of earlier builds (Rover's is from 22 Nov), though the store held none of them.

*The run,* 22:04:20 to 22:05:05 UTC (45 s):

| Label | Derived | Skipped | Errors | Took |
|---|---|---|---|---|
| ListItem | 466 | 0 | 0 | 26 s |
| ListHeader | 50 | 0 | 0 | 4 s |
| ConceptHeader | 45 | 0 | 0 | 4 s |
| JSONSchema | 45 | 0 | 0 | 3 s |
| Property | 45 | 0 | 0 | 3 s |
| Set | 22 | 0 | 0 | 3 s |
| Superset | 48 | 0 | 0 | 2 s |

That is 721 derivations. The labels overlap, so they came to 516 entries. The control panel's log has no `[tapestry-derive] Error` line.

*After it:*
- `lifecycle status`'s cache part reads 3,621 nodes, all with a tapestryKey: 516 cached, 0 cached empty, 3,105 not cached. 3,105 is the count of production's tags, which no deriver builds. Staging reads 549 of 3,910 for the same reason (`GET /api/tapestry-key/status`, 2026-12-12).
- The store's `data.mdb` is 1.2 MB.
- In Chrome, signed in on production, at about 22:06 UTC, Rover's word page (`/explorer/node/40f952d9-224a-4794-ba0a-48fc4ae23ab6`) shows "Tier 2, schema-driven", with dog's fields: slug "rover", breed "goldenRetriever", name "Rover". It passes the JSON schema for the concept of dogs. RS5 is gone.

**Pointer:** the build's records are in the main checkout's `tmp/production-lmdb-build/`: the scripts (`run.sh`, `peek.sh`, `after.sh`), the pre-checks and the start (`run.log`), the build's log (`build.log`), the status after (`after.log`), and Rover's page (`rover-after-2026-12-12T2206Z.jpg`). Before: the main checkout's `tmp/production-tapestry-keys/` (`precheck.log` and `status-after.txt`, each with its cache part); story `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md` ("It shows", and "On staging and production (2026-12-09)"); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
