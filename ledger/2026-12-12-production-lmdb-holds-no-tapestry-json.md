# Production's Tapestry LMDB holds no Tapestry JSON, so the Explorer's word pages there show no fields from it

**Id:** 2026-12-12-production-lmdb-holds-no-tapestry-json
**Type:** bug
**Opened:** 2026-12-12 (closing OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label`, after production's `tapestry-keys` run)
**Status:** DONE
**Done:** 2026-12-12. On the owner's yes, production's store was built by a derive-all of the seven labels with derivers, from 22:04:20 to 22:05:05 UTC. On a second yes, a second pass from 22:29:15 to 22:29:24 UTC filled the parent slugs the first left null. The store now holds 516 words' Tapestry JSON, none with a null parent slug, and Rover's word page shows dog's fields at Tier 2. Recorded by TapestryProtocol/tapestry#428.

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
- **A firmware install's Pass 3** runs it as part of the install. By default Passes 1 and 2 run first and sign and publish firmware's concepts again (the install can switch them off). The community references always run, and Pass 3 itself also applies enumerations and wires implicit elements. That is far more writing on production than the store needs.
- **The Dashboard's Derive All** sends the seven calls from a browser, through nginx. Its card shows only once `GET /api/tapestry-key/status` answers. On 2026-12-12 nginx answered that read on production with a 504 at 60 s, and in 14 s when it was asked again. If one of the seven calls is cut off that way, the Dashboard stops its loop, and the labels after it don't run.
- **So the seven calls ran inside the container,** over the trusted loopback, with no browser and no nginx: `POST /api/tapestry-key/derive-all/<label>`, in Pass 3's order (ListItem, ListHeader, ConceptHeader, JSONSchema, Property, Set, Superset), started with `docker exec -d` and logging to a file on the data volume.

*What it writes:* each node's Tapestry JSON into the store, and `tapestryJsonUpdatedAt` on the node. The entry's `rebuiltFrom` names the deriver that built it (`derive:<label>`), which is the node's most specific label with a deriver, not the label the call named: Rover's reads `derive:ListItem`. Nothing else in the graph changes. Each word's JSON comes from the graph: all 455 of production's `json` tags are inline and none is offloaded (`GET /api/tapestry-key/offload-status`). So no backup was taken first. The latest backup, `20261212T210958Z-5344d3b3`, was taken by the `tapestry-keys` run at 21:09:58 UTC, before that run changed anything, so restoring it would undo that run too.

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

That is 721 derivations. The labels overlap, so they came to 516 entries. Each call answered `errors: 0`. Read before the second pass, the control panel's error log, `brainstorm-error.log`, kept since the container last started (before this run), held no `[tapestry-derive] Error` line. (`peek.sh` searched the output log instead, which those lines never reach, so its own "0" proves nothing.)

*After it:*
- `lifecycle status`'s cache part reads 3,621 nodes, all with a tapestryKey: 516 cached, 0 cached empty, 3,105 not cached. 3,105 is the count of production's tags, which no deriver builds. Staging reads 549 cached of 3,910 (`GET /api/tapestry-key/status`, 2026-12-12).
- The store's `data.mdb` is 1.2 MB.
- In Chrome, signed in on production, at about 22:06 UTC, Rover's word page (`/explorer/node/40f952d9-224a-4794-ba0a-48fc4ae23ab6`) shows "Tier 2, schema-driven", with dog's fields: slug "rover", breed "goldenRetriever", name "Rover". It passes the JSON schema for the concept of dogs. RS5 is gone.
- **One build from an empty store leaves some parents' slugs out.** A word's entry names the sets it belongs to as `{ tapestryKey, slug }`, and the deriver takes each slug from that set's own entry, as it stands at that moment (`resolveSlug` in `src/lib/derivers/word.js` and `set.js`). A word built before its sets in the same pass gets `slug: null` for them. The 516 keys were listed through the public `POST /api/neo4j/query`, and each entry was read through the public `GET /api/tapestry-key/:key`. By 22:23 UTC, 138 of the 516 entries held 252 such nulls, among 2,945 references, and they named 27 distinct parents. Each of those 27 had an entry with a slug by then, and each derive rebuilds `graphContext`, so a second pass of the same derive-all would fill them all. Rover's entry, read at 22:20 UTC, had none: it names its set's slug, "dogs". Staging's store, filled the same way on 2026-12-09, had 12 entries with such nulls, naming 11 parents that all had slugs.

*The second pass,* on the owner's "Yes, run it again":
- **Before it,** the same checks: deploy-safety answered safe at 22:28:55 UTC, no production deploy was running or queued, and no PR into main was open. Merges into main were held from about 22:29 to 22:30 UTC.
- **The run,** 22:29:15 to 22:29:24 UTC (9 s): the same seven calls, with a log of its own. Each label derived the same counts as the first pass, with 0 skipped and 0 errors, and the error log still held no `[tapestry-derive] Error` line.
- **After it:** the cache part reads as before, 516 cached, 0 cached empty and 3,105 not cached, and the store's `data.mdb` is 1.3 MB. Read the same way at 22:31 UTC, none of the 2,945 references holds a null slug. At about 22:31, Rover's word page shows the same Tier 2 fields and verdict as before.

*The same pass on staging,* on the owner's "Yes, run it on staging", to fill its 12 entries' nulls:
- **Before it:** staging's deploy-safety answered safe at 23:03:05 UTC, and no staging deploy was running or queued. The deployed commit was `0238c1aa1` (#426). PRs into staging were open, so merges into staging were held from about 23:03 to 23:04 UTC. The store held a 2.1 MB `data.mdb`, and its error log held no `[tapestry-derive] Error` line.
- **The run,** 23:03:29 to 23:03:43 UTC (14 s), with the same seven calls: 492 ListItems, 57 ListHeaders, 46 ConceptHeaders, 50 JSONSchemas, 49 Properties, 28 Sets and 54 Supersets, 776 derivations in all, each call with 0 skipped and 0 errors. The error log still held no `[tapestry-derive] Error` line.
- **After it:** staging's cache part reads as before, 3,910 nodes, 549 cached, 0 cached empty, 3,361 not cached, and its `data.mdb` is 2.2 MB. Read the same way at about 23:05 UTC, none of its 549 entries holds a null parent slug.

**Pointer:** the build's records are in the main checkout's `tmp/production-lmdb-build/`, listed in its `README.md`: the scripts (`run.sh`, `peek.sh`, `after.sh`), the pre-checks and the start (`run.log`), the build's log (`build.log`), the status after (`after.log`), Rover's page (`rover-after-2026-12-12T2206Z.jpg`) and entry (`rover-entry-after-pass1.json`), the null-slug reads (`null-slugs.mjs` and `null-targets.mjs`, with their output in `null-slugs-prod.txt`, `null-targets-prod.txt` and `null-targets-staging.txt`), the second pass (`run2.sh`, `peek2.sh`, `run2.log`, `build2.log`, `after2.log`, `null-slugs-prod-pass2.txt`), and staging's pass (`run-staging.sh`, `peek-staging.sh`, `after-staging.sh`, `run-staging.log`, `build-staging.log`, `after-staging.log`, `null-targets-staging-after.txt`). Both production passes' logs are also on production's data volume, at `/var/lib/brainstorm/lmdb-build-20261212.log` and `lmdb-build-20261212-pass2.log`, and staging's is on staging's, at `/var/lib/brainstorm/lmdb-build-20261212-staging.log`. Each script stops if its log is already there, so a later run needs another log name. Before: the main checkout's `tmp/production-tapestry-keys/` (`precheck.log` and `status-after.txt`, each with its cache part); story `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md` ("It shows", and "On staging and production (2026-12-09)"); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
