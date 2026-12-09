# Test Plan: Story 5 — The Tapestry LMDB on the data volume, and in `lifecycle backup` and `restore`

**Story:** `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`
**ADR:** `engineering-team/decisions/tapestry-lmdb-protocol/0003-the-lmdb-on-the-data-volume-and-in-the-backup.md` (with Amendment 1)
**Date:** 2026-12-08

## Coverage map

All the new tests are in `test/operations/lifecycle/store-on-volume.test.js`. It sits under `test/operations/`, so `test/operations.test.js` finds and runs it, and it needs no registry line. Three tests in existing suites change, because the story changes what they pin.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | V1 — with no `TAPESTRY_LMDB_PATH`, the store is `<BRAINSTORM_BASE_DIR>/tapestry-lmdb`, mode 0700, and a new process with a new HOME (a recreated container) reads its entries | store-on-volume | integration (child processes) |
| AC1 | V2 — `storePath()`: `TAPESTRY_LMDB_PATH`, else `<BRAINSTORM_BASE_DIR>/tapestry-lmdb`, else `/var/lib/brainstorm/tapestry-lmdb`; read when called; opens nothing | store-on-volume | unit (child) |
| AC1 | V3 — all three compose files mount a volume at `/var/lib/brainstorm`, and none of them, nor the Dockerfile, supervisord or the entrypoint, sets `TAPESTRY_LMDB_PATH` | store-on-volume | static |
| AC1, AC2 | M5 — with `TAPESTRY_LMDB_PATH` set, the store is there and nowhere else, and the legacy store is left byte for byte | store-on-volume | integration (child) |
| AC2 | M1 — the first open takes in every legacy entry, then renames the legacy folder to `lmdb.moved-<UTC time>`, which still holds every entry | store-on-volume | integration (child) |
| AC2 | M2 — the move never puts over an entry the new store holds; it adds only the keys the new store lacks | store-on-volume | integration (child) |
| AC2 | M3 — a later open moves nothing again: same entries, one renamed folder, its bytes untouched | store-on-volume | integration (child) |
| AC2 | M4 — no legacy folder, or one with no `data.mdb`: the store opens, nothing is made or renamed | store-on-volume | integration (child) |
| AC2 | M6 — a legacy `data.mdb` that isn't an LMDB is left where it is, byte for byte, and the store opens anyway (ADR Decision 2) | store-on-volume | integration (child) |
| AC3 | K1 — a backup holds `tapestry-lmdb/data.mdb`, every entry with its content, and no `lock.mdb`. Its manifest names it with size and sha256, and `store.entries`, at version 1. The answer's `holds.storeEntries` gives the count. The backup holds exactly the taken-backup members. The live store is untouched. | store-on-volume | integration (harness, fake system) |
| AC3 | K2 — the member is written after `stop neo4j` and before `start neo4j`, by the fake supervisor's timestamps | store-on-volume | integration (harness) |
| AC3 | K3 — a store never opened: the member is there, empty; `store.entries` and `holds.storeEntries` are 0 | store-on-volume | integration (harness) |
| AC3 | K4 — `list-backups`: `storeEntries` is the count for a backup that holds the store, `null` for one from before | store-on-volume | integration (harness) |
| AC3 | B2 (changed) — a backup taken here holds exactly the taken-backup members, the store's included, each named in the manifest and mode 0600 | backup | integration (harness) |
| AC3 | B7 (changed) — offloaded tags are still counted, and no longer warned about | backup | integration (harness) |
| AC3 | O2 (changed) — with no owner's key, a backup holds exactly the taken-backup members | owner-assistant-backup | integration (harness) |
| AC4 | R1 — a restore puts the backup's entries in place of the live store's, exactly (an entry made since is gone). The answer's `store` is `{ restored: true, entries }`, with no out-of-step warning. | store-on-volume | integration (harness) |
| AC4 | R2 — the safety backup carries the live store as it was before the restore | store-on-volume | integration (harness) |
| AC4 | R3 — a backup from before leaves the store as it is. `store` is `{ restored: false, entries: null }`, the out-of-step warning stays, and a warning says it holds no store. | store-on-volume | integration (harness) |
| AC4 | R4 — a member that matches its manifest but isn't an LMDB: the restore fails, and the graph (its transaction and counts) and the store are as they were, with the graph database running | store-on-volume | integration (harness) |
| AC4 | R5 — a member that isn't the file its manifest recorded is refused 422 `damaged-backup`, and nothing stops | store-on-volume | integration (harness) |
| AC4 | R6 — no scratch folder is left in the backups folder, and the restored backup's folder is byte for byte as it was (no `lock.mdb`) | store-on-volume | integration (harness) |
| AC4 | U1 — download sends the store's member just before `neo4j.dump`, byte for byte | store-on-volume | integration (harness) |
| AC4 | U2 — upload keeps a backup carrying the store, byte for byte, and answers `holds.storeEntries`. It refuses 422 `not-a-backup` when the manifest and the members disagree about the store, either way. | store-on-volume | integration (harness) |
| AC5 | D1 — BIBLE §29/§30 name `/var/lib/brainstorm/tapestry-lmdb`, say a backup carries the store, and no longer say it's on no volume. OPERATIONS.md §16 names `tapestry-lmdb` and no longer says a backup doesn't hold the LMDB. ADR 0001 links ADR 0003. The epic file lists story 5. | store-on-volume | static |

### Added at review round 1 (tests first, commit 8bbd0217b)

| Finding | Test | Level |
|---|---|---|
| N1 | M7 — a process that finds the legacy folder already moved by another logs no error | integration (child) |
| N2 | M8 — a folder named by `TAPESTRY_LMDB_PATH` keeps its own mode | integration (child) |
| N3 | M9 — a legacy path that is a symlink to the store is no legacy store | integration (child) |
| N4 | R4 (rewritten) — a store member that isn't an LMDB is refused 422 `damaged-backup` before anything stops; U4 — upload refuses it 422 `not-a-backup` | integration (harness) |
| N5 | R7 — a replace that fails inside its transaction leaves every live entry; R8 — a dead restore's scratch folder goes at the next recovery; U3 — optional members sit by their anchors, alone or together | unit (child) / integration (harness) / unit |
| B1, N7, N8 | D2 — the offload routes' answer and API reference, OPERATIONS §16's recovery note, the epic's tense | static |

Before the fixes, M7, M8, M9, R4, U4 and D2 failed and R7, R8 and U3 passed; after them, 30 of 30.

## Edge cases

- [x] **A store never opened** (K3), and an empty or missing legacy folder (M4).
- [x] **Two copies of one key,** in the legacy store and the new one (M2).
- [x] **A second open after the move** (M3), and a second process running the same move. That one isn't driven at once; M2 and M3 together cover a move that finds its keys already there.
- [x] **A legacy store that can't be read** (M6).
- [x] **A damaged member,** with the wrong bytes (R5), or with the right bytes that aren't an LMDB (R4).
- [x] **Old backups:** restore (R3), the list (K4), and the existing download, upload and list suites, which still pass on backups without the member.
- [x] **Values larger than one LMDB page** (`k-saved-b` is a 3 KB value), so overflow pages are copied and restored.
- [ ] **A derive that writes during the backup's offline window.** Not covered: the ADR accepts that such an entry may or may not be in the copy, and it is a rebuildable copy.
- [ ] **A real container recreate and a real `docker compose` volume.** Not covered by the suite. V3 checks the mounts statically and V1 the path. The live check below covers the rest.

## Test infrastructure

- **Runner.** Node's own runner, through the suite kit in `test/helpers/lifecycleFakes.js`.
- **New fixtures in `lifecycleFakes.js`:**
  - `STORE_MEMBER`, `TAKEN_ORDER` and `STORE_OPTIONS`;
  - `writeStore(dir, entries)` and `readStore(dir)`, which reads a copy so it never leaves a `lock.mdb` beside a backup;
  - `writeBackup`'s `o.store` (a real LMDB member and `manifest.store`) and `o.storeBytes` (raw bytes);
  - `backupMembers` sends the store's member when a folder holds one.
- **The store's own tests** run `src/lib/tapestry-store.js` in child processes with a temporary `BRAINSTORM_BASE_DIR` and `HOME` and no `TAPESTRY_LMDB_PATH`. That relies on ADR 0003 Amendment 1's default: nothing is written under `/var/lib`.
- **The lifecycle tests** use the temporary instance, whose store is `TAPESTRY_LMDB_PATH=<instance>/lmdb`, a real LMDB. The job runs in the harness's process with the fake supervisor, neo4j-admin and graph.
- **No Concept Graph API, no stack, no firmware precondition.** Everything is stack-free.
- **On this Mac,** every run goes through a wrapper:
  - a stub `curl` and a stub `docker` first on `PATH`;
  - a `BRAINSTORM_CONF_PATH` whose `NEO4J_URI` is a closed port;
  - dead `BRAINSTORM_BASE_URL` and `TAPESTRY_PORT`;
  - `TAPESTRY_CONTAINER` and `TAPESTRY_CONTAINER_PORT` unset.

  The local container is the agent-memory instance, and the full `npm test` must not run here. Every run so far logged no `safebin:` refusal.
- **Suites that open the store without setting its path.** After the change, they open `<BRAINSTORM_BASE_DIR or /var/lib/brainstorm>/tapestry-lmdb` instead of `$HOME/.tapestry/lmdb`. A probe on 2026-12-08 ran every suite that loads the store, its derive step, its resolver or the tapestry-key routes and doesn't set `TAPESTRY_LMDB_PATH`. That was 14 suites, each with a fresh temporary HOME. None made `$HOME/.tapestry/lmdb`, and all passed. So none opens the real default store, and the new default changes none of them.

## How to run

On this Mac, through the wrapper:

```
safe-run.sh test/operations/lifecycle/store-on-volume.test.js
safe-run.sh test/operations/lifecycle/backup.test.js
safe-run.sh test/operations/lifecycle/owner-assistant-backup.test.js
```

The suites that use the changed helper also run: `download-backup`, `upload-backup`, `list-backups`, `restore`. CI runs them all through `npm test`.

**Live check after the merge, by hand.**
1. On staging: after the deploy, take a backup, and check its answer's `holds.storeEntries`.
2. Redeploy, or recreate the container, and check that an entry written before reads back with `GET /api/tapestry-key/<key>`.
3. Restore that backup, and check the answer's `store`.

**What the live check found on staging.**
- **2026-12-09, after the deploy of TapestryProtocol/tapestry#274** (merge `4f4bde9a9`, run 48224429980):
  - The control panel logged `[tapestry-store] LMDB opened at /var/lib/brainstorm/tapestry-lmdb`, and the folder is mode 0700. There is no `/root/.tapestry/lmdb`, as expected after a recreate.
  - Step 1: backup `20261209T040746Z-896dc985` holds `tapestry-lmdb/data.mdb` with no `lock.mdb`. Its manifest records `"store": {"entries": 0}`, and its answer gave `holds.storeEntries: 0` and no warnings. The graph was offline for 68 s (3.88 million nodes).
- **Step 2's entry, written 2026-12-09 at the owner's word:**
  - The Superset concept header's `json` tag (619 characters), copied into the store under the node's tapestryKey `286cf31c-8ec2-46da-ac0e-4a4e420cfab6`. It was written through the store module, so Neo4j wasn't touched; the node's `tapestryJsonUpdatedAt` stays `1795323304`.
  - The envelope's `updatedAt` is `1796790471`, its `source` names this check, and it has no `rebuiltFrom`.
- **Step 2, across the redeploy of TapestryProtocol/tapestry#275** (merge `718b1149b`, run 48230880217, a docs-only change that still rebuilt the image and recreated the container at 04:46:49Z): the entry read back byte-identical to the copy saved before, with the same `updatedAt` and no `rebuiltFrom`. The new container logged the same open line and found the store file last written at 04:27, before the deploy. **The store survives a redeploy.**
- **Step 3, a restore, 2026-12-09:**
  - Backup `20261209T050232Z-2855b0f4` was taken first, so the restore would roll the graph back by only minutes. Its answer gave `holds.storeEntries: 1` and no warnings; offline 74 s.
  - A marker entry, under a key no node has, was then written to the live store, which then held 2 entries.
  - `tapestry lifecycle restore --backup 20261209T050232Z-2855b0f4` answered `store: {restored: true, entries: 1}`, with the graph's transaction and counts exact and no warnings; offline 103 s. Its safety backup `20261209T050501Z-452fdcf6` holds the store with `"entries": 2`, the marker included.
  - Afterwards the Superset entry read back byte-identical, the marker was gone, and no `.restore-<runId>` folder was left. Staging answered normally.
  - **Restore puts the backup's store in place of the live one, whole.**
- The Superset entry is left in staging's store, as a copy; Neo4j still holds the node's JSON.

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-08, on branch `feat/tapestry-lmdb-protocol-store-safe` on top of `b4202cc6d`, through the wrapper:

```
operations: lifecycle: the Tapestry LMDB on the data volume and in the backup: 4 passed, 18 failed, 0 skipped
  PASS  V3, M5, R4, R5   (what must not change; R4 and R5 because today's manifest check refuses
                          any backup naming the store, with damaged-backup and nothing changed)
  FAIL  V1  stats().path is <BRAINSTORM_BASE_DIR>/tapestry-lmdb (…/data/tapestry-lmdb); got "…/home/.tapestry/lmdb"
  FAIL  V2  with neither variable, /var/lib/brainstorm/tapestry-lmdb; got {"path":"no storePath()"}
  FAIL  M1  the first read finds the legacy entry in the store — nothing is moved
  FAIL  M2  the key it lacked, k-live-c, is moved in; got undefined
  FAIL  M3  the first open renamed the legacy folder; got []
  FAIL  M4  no legacy folder is made — today the store opens $HOME/.tapestry/lmdb itself
  FAIL  M6  the store opens and works; got {"unparsed":""} — today the child opens the junk legacy store itself, and dies
  FAIL  K1–K3  the backup holds tapestry-lmdb/data.mdb; it holds [admins.json, identity/…, manifest.json, neo4j.dump]
  FAIL  K4  a backup that holds the store: storeEntries 2; got holds with no storeEntries
  FAIL  R1, R2, R6  'r' must answer 200; got 422 damaged-backup: its manifest field /files must NOT have additional properties
  FAIL  R3  the answer's store is { restored: false, entries: null }; got undefined
  FAIL  U1  the members are […, tapestry-lmdb/data.mdb, neo4j.dump]; got […, identity/master-key, neo4j.dump]
  FAIL  U2  the upload answers 200; got 422 not-a-backup: it holds 'tapestry-lmdb/data.mdb', which a backup doesn't
  FAIL  D1  BIBLE §29 or §30 says the store is at /var/lib/brainstorm/tapestry-lmdb

backup: 19 passed, 2 failed — B2 (no store member yet), B7 (the offloaded warning is still given)
owner-assistant-backup: 12 passed, 1 failed — O2 (no store member yet)
download-backup 7/0, upload-backup 10/0, list-backups 6/0, restore 23/0 — unchanged by the helper's additions
```
