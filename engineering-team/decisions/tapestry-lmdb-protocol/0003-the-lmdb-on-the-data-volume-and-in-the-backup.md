# ADR 0003: The Tapestry LMDB on the data volume, and in `lifecycle backup` and `restore`

**Status:** Accepted
**Date:** 2026-12-08
**Story:** `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`

## Context

Story 5 builds step 1 of the handoff doc's §7: the store first. ADR 0001's Decision 9 makes it the precondition for any value that exists only in the LMDB. The owner answered three questions at planning (2026-12-08): a backup carries the whole store for now; entries in today's place are carried over; the map size and the ceiling on one value wait.

**The store today.**

- `src/lib/tapestry-store.js:26–27` opens one LMDB environment at `TAPESTRY_LMDB_PATH`, or `$HOME/.tapestry/lmdb`. The control panel runs as root with `HOME="/root"` (`docker/supervisord.conf:67`), so in a container the store is `/root/.tapestry/lmdb`. The path is fixed when the module loads.
- It is on no volume. `docker-compose.yml` and `docker-compose.dev.yml` mount `tapestry-data` at `/var/lib/brainstorm`. A hosted brain's template mounts `data` at `/var/lib/brainstorm` (`deploy/templates/brain.compose.yml:25–29`). The backups already live there (`src/operations/catalog/lifecycle/_store.js:22`, `/var/lib/brainstorm/backups`).
- **Who opens it:** the control panel, through the derive step, the tapestry-key routes, the resolver, seed-firmware and the schema judge. Nothing else does. The lifecycle jobs run in a worker process of their own (`_worker.js`), spawned by the control panel, and today they don't open it.
- **What it holds, read 2026-12-08:**
  - staging, production, david.tapestry.ninja and avi.tapestry.ninja: no entry under any keyed node's key;
  - this Mac's local instance, whose repo is bind-mounted into the container so code changes reach it without a recreate: a 1.1 MB `data.mdb`, last written 2026-11-16.
- **What a deploy does to it.** On the droplets and the hosted brains, a deploy is a new image, so a new container. By the time new code starts there, the old store is already gone. A carry-over can only reach a store whose container outlives a code change: the local stack's bind mount, or any instance restarted on new code without a recreate.

**Backup and restore today** (ADR graph-operations-foundation/0002; `_jobs.js`):

- **The backup** pauses the writers, stops Neo4j, dumps it, then starts it again. It writes `neo4j.dump`, `admins.json`, the identity files and, last, `manifest.json`.
- **The restore** takes a safety backup in the same offline window. It loads the backup's dump and checks the loaded store's last transaction. If either step fails, it loads the safety dump back, and only then starts Neo4j and puts the keys and admins in place.
- **The member lists.** `OPTIONAL_MEMBERS` (`_store.js:33`) already carries a file that only some backups hold, the owner's own assistant key. A file there is in the manifest's `files` exactly when the backup holds it, and `payloadOf` and `membersOf` order it. Restore's checks (`_common.js:105–118`), the download and the upload's checks (`upload-backup.js:95–101`) all follow those lists.
- **The two warnings today.** A backup warns that offloaded `json` tags' content isn't in it. A restore warns that the cache may be out of step with the restored graph.

**lmdb-js 3.5.2.** `db.backup(dir, compact)` copies a live environment into an existing directory as `dir/data.mdb`, consistent as of one read transaction (`node_modules/lmdb/open.js:431`). It was checked on this Mac on 2026-12-08: the copy opens read-only with the store's own options and reads back every entry. LMDB lets several processes share one environment on one host, so the worker can open the control panel's store while the control panel has it open.

**Concepts.** None touched. No firmware change.

## Options considered

### Option A — The data volume by default, lmdb's own copy in the backup, a restore in one transaction

- **Where.** The store's default path moves to `/var/lib/brainstorm/tapestry-lmdb`, on the data volume in every compose file, with no compose or Dockerfile change. `TAPESTRY_LMDB_PATH` still wins.
- **The move.** At the first open, the store takes in today's `$HOME/.tapestry/lmdb`, key by key, never over an entry it already holds, then renames the old folder aside.
- **The backup** copies the store with `db.backup(…, true)` inside the offline window, as an optional member.
- **The restore** reads the backup's copy and replaces the live store's entries in one write transaction, still offline. A failure there rolls the graph back, as a failed load does today.
- **Pros.** It reaches every way of running an instance through the one volume all three already mount. It reaches the local stack without a recreate, since the default is code. It keeps the backup and restore inside their existing window and lock. A restore needs no control panel restart. The copy is exact for any value, a future JPEG included.
- **Cons.** A default under `/var/lib` is wrong for a run outside a container that sets no path, as the backups' default already is. A backup's size grows by the store's.

### Option B — A volume of its own at `/root/.tapestry`

- A fifth named volume in `docker-compose.yml`, the dev compose file and the brain template, mounted at `/root/.tapestry`.
- **Pros.** No code change for the path.
- **Cons.**
  - Each hosted brain runs from its own copy of the template (`/opt/brains/<slug>/docker-compose.yml`), so each needs a rewrite.
  - It reaches the local stack only on a recreate, which loses the 1.1 MB store the move must keep.
  - It does nothing for the backup, which still has to read the store from wherever it is.

### Option C — As A, but the restore swaps the files

- The restore stops the control panel, puts the backup's `data.mdb` in place of the store's, and starts it again.
- **Pros.** No entry-by-entry copy.
- **Cons.**
  - Every restore restarts the control panel. Today only one whose key changed does.
  - A file replaced under an open environment corrupts it, so the stop must be certain.
  - A failure between the swap and the start has no transaction to fall back on.

### Option D — As A, but the backup writes the entries as JSON lines

- **Pros.** Readable, and independent of the LMDB's file format.
- **Cons.** Not exact for values that aren't JSON: msgpack types today, and a JPEG once the value table exists. BIBLE §30's lossless serialization is a separate, open question, and this story doesn't settle it.

## Decision

We chose **Option A**. It's the only option that keeps the local instance's store, and it puts the store where every instance already keeps its data and its backups. The backup and restore need no new window, lock or restart.

**1. Where the store is.**

- `tapestry-store.js` reads its path when it opens, not when the module loads, through an exported `storePath()`: `TAPESTRY_LMDB_PATH` when set, else `/var/lib/brainstorm/tapestry-lmdb`. That's the backups' pattern (`_store.js:52`).
- The folder is made if missing, mode 0700, as the backups' folder is.
- No compose file, template or Dockerfile changes.
- An instance that sets `TAPESTRY_LMDB_PATH` keeps its store where it is, and nothing is moved for it (story AC1).

**2. The move, once (story AC2).**

- When the store first opens in a process, with `TAPESTRY_LMDB_PATH` unset, it looks at the legacy path, `$HOME/.tapestry/lmdb` (`/root` when `HOME` is unset). If that holds a `data.mdb`, the store:
  1. opens it read-only, with the store's own options;
  2. in one write transaction on the new store, puts every legacy entry whose key the new store doesn't hold;
  3. closes it, and renames the legacy folder to `lmdb.moved-<UTC time, as backup ids write it>` beside it.
- Nothing is deleted. The renamed folder stays until someone removes it.
- It logs how many entries it moved and how many it found already there.
- A later open finds no legacy `data.mdb`, and does nothing.
- If any step fails, it logs why, leaves the legacy folder as it is, and opens the new store anyway. The next open tries again. Since it never puts over a key the new store holds, a retry or a second process doing the same at once changes nothing twice.

**3. A backup carries the store (story AC3).**

- The member is `tapestry-lmdb/data.mdb`, an optional member. It is the first optional member that every new backup holds, and its absence marks a backup from before this change.
- In `takeBackup`, right after the dump and before Neo4j starts again, the worker:
  - makes `<backup>/tapestry-lmdb/`;
  - copies the store into it with lmdb's compacting copy, through a new `tapestry-store.copyTo(dir)`, which opens the store if need be (so the move of Decision 2 can run first);
  - opens the copy read-only, counts its entries, closes it, and removes the `lock.mdb` that the read-only open leaves, so the folder holds only the member.
- With the writers paused and the graph offline, nothing can derive meanwhile (a derive reads the graph). So the graph and the store in one backup are as of the same moment. The one exception is a derive already past its graph reads when the window began; its entry may or may not be in the copy, and it's a copy the graph can rebuild.
- An instance whose store was never opened gets one now, empty, and its backup holds zero entries.
- **The manifest** gains an optional `store: { entries }`, and its `files` names the member. `manifestProblem` accepts a manifest without either, so older backups stay valid. The version stays 1.
- **What the answers say.** `summaryOf`'s `holds` gains `storeEntries`, the count, or `null` for a backup that holds no store. That covers the backup's answer, `list-backups`, the upload's answer and status's latest backup. `HOLDS` in `_common.js` says so.
- **The offloaded-tags warning goes** from the backup, since the backup now carries their content. The manifest keeps the count.
- **The member's place.** `OPTIONAL_MEMBERS` becomes ordered, with each optional member's place: the owner's key after `identity/master-key`, as now, and the store just before `neo4j.dump`. So the dump stays last in an archive.

**4. A restore puts the store back (story AC4).**

- **The safety backup** carries the store too, taken the same way (Decision 3). So "the graph as it was is in the safety backup" holds for the store as well.
- **Then, still offline,** after the load and its transaction check pass, the worker replaces the store from a backup that holds one, through a new `tapestry-store.replaceFrom(dir)`:
  1. copy the member to a scratch folder under the backups folder, `.restore-<runId>/`, so opening it leaves nothing in the backup's own folder;
  2. open the copy read-only;
  3. in one write transaction on the live store, clear it and put every entry;
  4. close the copy and remove the scratch folder;
  5. answer how many entries it put.
- **If the replace fails,** the transaction leaves the store as it was. The restore treats it as a failed load: it loads the safety dump back, and the graph and the store are both as they were. The answer says so, as today's rollback does.
- **A backup that holds no store** leaves the store as it is. It keeps today's out-of-step warning and adds one: "Backup <id> holds no store: it was taken before backups carried one. The store is as it was."
- **The answer** gains `store: { restored, entries }`: `true` and the count, or `false` and `null`.
- **The warnings.** The out-of-step warning goes for a backup that holds the store. The offloaded-tags warning stays only for one that doesn't.
- The control panel keeps the store open throughout, and reads the replaced entries on its next read. No restart.

**5. Download and upload (story AC4).** They follow `membersOf` and `payloadOf`, so the store's member travels and is checked like the others. An instance still on older code refuses an upload of a new backup: "it holds 'tapestry-lmdb/data.mdb', which a backup doesn't". That's accepted (Consequences).

**6. ADR 0001's rule stands.** Nothing in this ADR writes a value that exists only in the store. The store still has one table, and the derive step still writes under a node's own key. Decision 9 is met in part: the store is on the volume, and a backup carries it. Its other half, the value table, is step 2.

## Consequences

**What this enables.**
- A store that outlives its container, everywhere.
- A backup that is the whole instance's graph and store, in step. The two-tables story only has to narrow what the backup carries to the value table.
- The local instance keeps its store across the change.

**What it costs.**
- A backup grows by the compacted store. Today that's tiny, and up to 256 MB at the map's ceiling.
- The data volume holds the store and a copy of it in each backup.
- Resetting the cache no longer happens by itself on a recreate. It takes removing `/var/lib/brainstorm/tapestry-lmdb` with the control panel stopped. ADR 0001 already gave that up ("The store's directory can no longer be deleted to reset the cache") for the value table. Until the two tables exist, removing the folder removes everything in it.
- A run outside a container that sets no `TAPESTRY_LMDB_PATH` now needs `/var/lib/brainstorm` to be writable. Today's suites set the path; the Tester checks that every suite that opens the store does.
- A new backup can't be uploaded to an instance on older code.

**Debt and follow-ups.**
- The renamed legacy folder stays on the local instance until removed by hand.
- The size of one value, and the map, wait for the story that first writes large values (the owner, 2026-12-08).
- The two-tables story changes Decision 3 to copy the value table only, and Decision 4 to replace the value table only. It also decides what a restore does to the cache table, which is likely to drop it.

**Firmware reinstall required?** No.

## Implementation notes

**`src/lib/tapestry-store.js`.**
- `DEFAULT_PATH = '/var/lib/brainstorm/tapestry-lmdb'`, and `storePath()` as Decision 1. `getDb()` opens `storePath()` and runs the move of Decision 2 before its first return.
- `legacyPath()` is `path.join(process.env.HOME || '/root', '.tapestry', 'lmdb')`.
- The open options stay one constant, `{ compression: true, mapSize: 256 MB }`, used for the store, the legacy store and every copy.
- New: `copyTo(dir)` resolves `{ entries }` (Decision 3), and `replaceFrom(dir)` resolves `{ entries }` (Decision 4, steps 2–4; the caller owns the scratch folder). `close()` stays.
- `stats()` keeps reporting `path`, now `storePath()`.

**`src/operations/catalog/lifecycle/_store.js`.**
- Optional members: `'tapestry-lmdb/data.mdb'` with its place (Decision 3). `membersOf` places each optional member by its anchor.
- `MANIFEST_SCHEMA`: optional `store: { entries: int }`.
- `summaryOf`: `holds.storeEntries`.

**`src/operations/catalog/lifecycle/_jobs.js`.**
- `takeBackup`: the copy after `dumpTo`, before Neo4j starts; `payloadFiles` hashes the member; the manifest's `store`; no offloaded-tags warning.
- `runRestoreJob`: the same for the safety backup; the replace after the transaction check, inside the rollback path; the answer's `store`; the warnings of Decision 4.
- `recoverIfStale` (`_store.js`) also removes a leftover `.restore-<runId>/` scratch folder.

**`_common.js` and the operation files.**
- `_common.js`: `HOLDS.storeEntries`.
- `restore.js`: the result schema's `store`.
- `backup.js` and `restore.js`: the descriptions name the store among what a backup holds.
- `upload-backup.js` needs no change beyond the member lists. Check its ordering check against the anchored order.

**Docs (story AC5).**
- BIBLE §29 and §30: where the store is, and that a backup carries it, kept apart from what is decided and not yet built.
- OPERATIONS.md §16: the list of what a backup holds, and where the store is on the volume. Line 1192 says today that a backup doesn't hold "the LMDB cache".
- ADR 0001: a line on its "Decided, and built today" table, pointing here, for the row of Decisions 8 and 9 (step 1). Its own words are kept, as its Decision 11 asks.
- The epic file lists story 5.

**For the Tester (Phase 3), not the Implementer:**
- Suites that open the store and leave `TAPESTRY_LMDB_PATH` unset would now open `/var/lib/brainstorm/tapestry-lmdb`.
- The move needs a fixture legacy store under a temporary `HOME`.
- The restore's rollback on a failed replace needs a way to make the replace fail.
- **The local instance.** Never run the full suite against it: it is the instance this Mac's agents keep their memory in, and the suite writes to it live. The move on it is checked by hand after the merge, by its log line and by reading back one key.

## Out of scope

- Two tables, and what a backup or a restore does with each (step 2).
- The map size, and a ceiling on one value (question 2; deferred by the owner, 2026-12-08).
- The pointer (story 3), and the owner's Superset test.
- The offload, which stays closed.
- Rebuilding the cache after a restore of an old backup, and the cache operations (Loom A10.36).
- A lossless serialization of the self (BIBLE §30).

## Amendment 1 (2026-12-08, at Test Design) — a fact corrected, and the default's base folder

Two changes found while writing the tests. The decision, Option A, stands.

**1. The local instance has no bind mount.** The Context and the Decision said this Mac's local instance has its repo bind-mounted, so the move would reach its 1.1 MB store. That is wrong. The container `tapestry` on this Mac is the agent-memory instance. `docker inspect` (2026-12-08) shows only its four volumes, `agent-memory_tapestry-*`, and no checkout. New code reaches it only through a rebuild, which recreates the container and drops `/root/.tapestry/lmdb` before the move can run.

- **Where the move does run:** a stack started from `docker-compose.dev.yml`, which bind-mounts the repo over the image's code (line 20), when its control panel restarts on new code. It also runs on any instance restarted on new code without a recreate.
- **The agent-memory instance:** its store holds copies the graph can rebuild (the offload is closed, and it holds no offloaded tag). Its next rebuild starts it on an empty store on the volume, as a recreate does today. Keeping it needs a hand copy of `data.mdb` into the volume before the rebuild. That is the owner's call, and outside this story.
- **Why A over B.** "The only option that keeps the local instance's store" is replaced by: A is the only option whose move reaches a running container on new code, and the only one that needs no compose file rewritten. Option B's other cons stand.

**2. The default follows `BRAINSTORM_BASE_DIR`.** Decision 1's default becomes `path.join(process.env.BRAINSTORM_BASE_DIR || '/var/lib/brainstorm', 'tapestry-lmdb')`, read when `storePath()` is called.

- That's how `src/config/settings.js:17` and `src/api/assistant/selfMapChoice.js:33` find the data volume. In a container it comes to the same path.
- It lets a test exercise the move with `TAPESTRY_LMDB_PATH` unset and nothing written under `/var/lib`. It also means a suite that sets `BRAINSTORM_BASE_DIR` and leaves the path unset opens a store in its own temporary folder.
- `TAPESTRY_LMDB_PATH` still wins, and still means "no move".

## Amendment 2 (2026-12-08, at Review) — a member that isn't an LMDB is refused first, and an existing folder keeps its mode

**Status:** proposed, for the owner to ratify at the next gate. The code already does what it says (review round 1, findings N4 and N2; commit `d957d274a`).

**1. Decision 4: a store member that isn't an LMDB is refused before anything stops.** Restore's checks (`verifyForRestore`) and upload now read the member's first 28 bytes for LMDB's magic, `0xBEEFC0DE` at byte 24. A member that lacks it is refused, 422 `damaged-backup` for a restore and 422 `not-a-backup` for an upload, before the graph goes offline. Decision 4 had the replace find it after the load, and roll the graph back. The check opens nothing, so it's safe in the control panel.

- **The rollback on a failed replace stays,** for a failure inside the replace's transaction. That transaction is all-or-nothing (test R7).
- **Why:** a load and a rollback cost an offline window. A member that looks like an LMDB but is damaged inside can still end the job outright, in lmdb's native code. That is so with or without this check, and the stale-lock recovery then starts the graph again.

**2. Decision 1: only a folder the store makes is mode 0700.** A folder already there, such as one an operator named with `TAPESTRY_LMDB_PATH` or one made by hand, keeps its own mode. Decision 1 set every open's folder to 0700. A store that changed the mode of a folder it doesn't own could stop opening there.
