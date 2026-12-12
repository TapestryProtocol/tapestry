# Story 5: The Tapestry LMDB on the data volume, and in `lifecycle backup` and `restore`

**Status:** Done
**Created:** 2026-12-08
**Type:** Feature
**Loom:** no task of its own. A10.54 is the parent decision task, and its story list names this build ("the LMDB on the data volume and in `lifecycle backup`"). A memo there names the pull request once it is open, as for story 4.

## Background

The Tapestry LMDB is the key-value store an instance keeps beside Neo4j, keyed by each node's tapestryKey (BIBLE §29). The owner wants it to become the home of large values, so that Neo4j stays lean. ADR tapestry-lmdb-protocol/0001 decides that (Decisions 7 and 8), and sets a rule first (Decision 9): nothing is written to the LMDB as its only copy until the store is on the data volume and `lifecycle backup` and `restore` carry it. This story is that first step, step 1 of the build in [the handoff doc's §7](../../../docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md).

**What is true today:**

- The store is inside the container, in the root user's home directory. It is on none of the container's volumes: not on the four of `docker-compose.yml`, and not on the four of a hosted brain's compose template. So every recreated container starts with an empty store: a deploy, an image update, or the hosted brains' roll onto a new image.
- `lifecycle backup` holds the graph, the assistant's key and the admin list, and not the store (OPERATIONS.md §16). A restore warns that the cache may be out of step with the restored graph.
- **It shows.** Read on 2026-12-08, no keyed node has an entry in the store on staging, production, david.tapestry.ninja or avi.tapestry.ninja. On david.tapestry.ninja, 47 concept headers, the Superset header among them, record a derive into the store (on 2026-11-16 for the Superset header), and none of those entries is there now.

Everything in the store today is a copy the graph can rebuild, since the offload is closed (story 4). So nothing has been lost that matters yet. It would, the first time the owner keeps a value there and nowhere else, which is what he asked to try on 2026-12-08, with the Superset header as the test.

**Who is affected.** The owner of every instance, whose store doesn't outlive the container. An operator who takes a backup to keep a copy of the instance, and gets one without the store.

## User-facing description

As the owner of a Tapestry instance, I want the Tapestry LMDB kept where the instance's other data is kept, and carried by its backups, so that what I put there survives a redeploy and a restore, and so that the store is ready to hold values that exist nowhere else.

## Acceptance criteria

- [ ] **AC1 — The store outlives the container.** Given an instance whose store holds an entry, when its container is recreated, then the entry is still there, with the same content, read by the same tapestryKey.
  - It holds for each way an instance is run: the repo's `docker-compose.yml` (local and the droplets), its dev compose file, and a hosted brain made from the launcher's template.
  - An instance that runs the store somewhere of its own choosing still can, as today.
- [ ] **AC2 — What the store held is carried over once.** Given an instance whose store holds entries in today's place, when it first starts after this change, then every one of those entries is in the store's new place, with its content, and the instance reads it from there.
  - The move never overwrites an entry already in the new place, and never deletes an old entry before its copy is in the new place.
  - A later start moves nothing again and changes nothing.
  - An instance whose old store is empty or missing starts normally.
- [ ] **AC3 — A backup carries the store.** When the owner or an admin runs `lifecycle backup`, then the backup holds the whole store alongside the graph, the assistant's key and the admin list.
  - The backup's answer, and `lifecycle list-backups`, say that it holds the store, and how many entries.
  - The graph and the store in one backup are in step: both are as they were at the same moment.
  - The warning that offloaded `json` tags' content is not in the backup goes, since the backup now carries it. Nothing else about how long the graph is offline changes for an empty or small store.
- [ ] **AC4 — A restore puts the store back.** When the owner or an admin restores a backup that holds the store, then the store holds exactly what the backup held: an entry written after the backup is gone, as a node made after it is.
  - The warning that the cache may be out of step doesn't appear for such a backup.
  - A backup taken before this change, which holds no store, still restores the graph as today, with today's warning, and says that it held no store. The store is left as it was.
  - `download-backup` and `upload-backup` carry the store with the rest, so a backup copied off the box and back restores it too.
- [ ] **AC5 — The docs say what is true.**
  - BIBLE §29 and §30 say where the store is and that a backup carries it, kept apart from what is decided and not yet built (the two tables, the pointer).
  - OPERATIONS.md §16 lists the store among what a backup holds, and says where it is on the data volume.
  - ADR 0001's table of what an instance does today marks step 1 built. Its rule stands: nothing goes into the store as an only copy until the two tables are built too (Decisions 9 and 10).
  - The epic file lists this story.

## Concepts touched

None. No concept and no firmware definition changes, so no firmware reinstall is needed.

## Out of scope

- **Two tables** (step 2). The whole store is backed up for now, cache included, on the owner's word at planning (2026-12-08). The two-tables story narrows the backup to the value table.
- **A larger map, and a ceiling on one value** (question 2). Deferred by the owner at planning, 2026-12-08, to the story that first writes large values.
- **Lifting Decision 9's rule.** After this story, nothing is yet written to the store as its only copy: that waits for the two tables and for a derive that leaves the value table alone (Decision 10).
- **The pointer** (story 3, Loom A10.54.c), and the owner's test with the Superset header.
- **The offload.** It stays closed (story 4). What it becomes is still the owner's to say (ADR 0001, Decision 13, e).
- **Rebuilding the cache after a restore of an old backup,** and the cache operations (Loom A10.36).
- **Shipping to production,** which waits for the owner's word.

## Open questions

None. The owner answered three at planning, 2026-12-08: a backup carries the whole store for now; the store's entries are carried over to the new place; the map size and the ceiling on one value wait.

**On staging and production (2026-12-09).**
- **CI.** TapestryProtocol/tapestry#274's full gate passed (run 48223084894). The promotion's required checks passed too: `stack-free` (run 48235678059) and `main-source-guard`.
- **Staging.**
  - #274 merged at 03:54:35 UTC as `4f4bde9a9`, after a safe verdict on the first check. Deploy run 48224429980 succeeded in 1 min 54 s.
  - The smoke test was clean on tiers 1–3 and 5. The served bundle carries the new captions, and the served API docs carry `storeEntries` and the restore's `store`, and no longer say "on no volume". Tier 4 was covered by the bundle check: the captions show only on a node with an offloaded tag, and staging had none.
  - The live check passed, at the owner's word for each server step. The test plan's "What the live check found on staging" has it whole:
    - the store opened on the volume, mode 0700;
    - a backup held it;
    - a hand copy of the Superset header's JSON survived the redeploys of #275 and #276;
    - a restore put the backup's store in place of the live one, whole.
- **Production.**
  - The promotion, TapestryProtocol/tapestry#277, was cut at `74135e280`. Its bundle was #274, #275 and #276 (docs only), and five PRs merged into staging before them: #267, #268, #269, #271 and #272. The owner approved the whole bundle.
  - It merged at 05:34:45 UTC as `928913ead`, with `--match-head-commit`, after a safe verdict on the first check. Deploy run 48237089586 succeeded in 3 min 08 s.
  - The smoke test was clean on tiers 1–3 and 5:
    - the served bundle moved to the build staging serves, with the new captions;
    - the served API docs carry `storeEntries`;
    - `/api/tapestry-key/status` gives 3,621 keyed nodes and an empty store, as expected after this last recreate.
- **Not yet:**
  - Production's store was not seen on the volume from the server: that needs the owner's word to sign in there.
  - david.tapestry.ninja and the other hosted Tapestries get this with their next build. Until then, their stores are still emptied on every rebuild.
  - The agent-memory instance on the owner's Mac loses its store at its next rebuild unless `data.mdb` is copied into the volume first (OPERATIONS §16). It holds only rebuildable copies.
- **Later (2026-12-12):** production's store was seen on the volume, at `/var/lib/brainstorm/tapestry-lmdb` (mode 0700). Its `data.mdb` was made on 2026-12-09 at 05:39 UTC and kept through every deploy since. It stayed empty until a derive-all built it that day, on the owner's yes (OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json`).
- **The run records** are in the main checkout's `tmp/lmdb-live-check/`, which git ignores.

## Linked artifacts
- ADR: [0003-the-lmdb-on-the-data-volume-and-in-the-backup.md](../../decisions/tapestry-lmdb-protocol/0003-the-lmdb-on-the-data-volume-and-in-the-backup.md)
- Test plan: [5-the-lmdb-on-the-data-volume-and-in-the-backup.test-plan.md](5-the-lmdb-on-the-data-volume-and-in-the-backup.test-plan.md)
- Review: [5-the-lmdb-on-the-data-volume-and-in-the-backup.md](../../reviews/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md) (two rounds)

## Deviations

- **The move checks a legacy `data.mdb` for LMDB's magic before opening it.** Opening a file that isn't an LMDB aborts the whole process in lmdb's native code, past any `try`/`catch`, so Decision 2's "on failure, log and open the store anyway" needs the check first. `replaceFrom` checks the same way and throws, which makes the restore roll back (R4). The magic is `0xBEEFC0DE` at byte 24, read from lmdb-js's own files and the agent-memory instance's store (2026-12-08).
- **The backup's copy is counted from a scratch copy**, removed at once, not by opening the member in place and deleting its `lock.mdb`. Either way the backup's folder ends holding only `data.mdb`; with the scratch copy nothing is ever opened inside it, as the restore's own scratch copy does (Decision 4).
- **Upload makes each member's own folder,** not only `identity/`, and accepts a `tapestry-lmdb/` folder entry in the tar. Decision 5 said upload needed nothing beyond the member lists; U2 showed it needed this too.
- **Two UI captions changed.** The Dashboard and a node's Overview page said "A backup doesn't carry the LMDB", which this story makes false. They now say a backup carries the LMDB as it was when taken, and that the node's next derive writes over the entry. Story 4's U5 still asks both pages to say what a backup does with an offloaded tag. The story didn't name them; AC3 drops the same claim from the backup's answer.
- **M1's assertion read one level too deep,** and was fixed in its own commit at Implementation (4eee2951c); what it asserts is unchanged.
- **Review round 1's fixes** (B1, N1–N5, N7, N8; N6 waits for the two-tables story):
  - **N4 moves a check earlier.** Restore and upload now refuse a store member that isn't an LMDB before anything stops (422 `damaged-backup` or `not-a-backup`), where ADR 0003 Decision 4 had the replace find it after the load and roll back. The rollback on a failed replace stays, for a failure inside its transaction; R7 checks that transaction directly, since no lifecycle test can make a valid-looking member fail without crashing the process.
  - **N2:** only a folder the store makes is set to 0700. A folder already there, such as one an operator named, keeps its own mode.
  - ADR 0003 Amendment 2 records N4 and N2 as changes to Decisions 4 and 1; the owner ratified it on 2026-12-08 (review round 2, N10). BIBLE §29 and OPERATIONS §16 say the mode as it now is (N9).
