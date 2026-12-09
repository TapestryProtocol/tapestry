# Review: Story 5 — The Tapestry LMDB on the data volume, and in `lifecycle backup` and `restore`

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-08
**Diff:** `git diff b4202cc6d..HEAD` (HEAD `e44ca8380`), branch `feat/tapestry-lmdb-protocol-store-safe`. Commits: `aadf3d14e` ADR 0003 Amendment 1; `77da16bb7` failing tests; `4eee2951c` M1 test fix; `e44ca8380` implementation. 20 files.
**Mode:** code. Feature, Standard strictness.
**Inputs:** the story (AC1–AC5, Out of scope, Deviations); ADR tapestry-lmdb-protocol/0003 (Decisions 1–6 and Amendment 1); the test plan; ADR 0001 (Decisions 9 and 10); BIBLE §29/§30; CLAUDE.md invariant 4.
**How it was done:** every result below comes from a file read or a command run for this review, in the worktree only. Line numbers are at HEAD `e44ca8380`. The reviewer wrote this file only; the session commits it.

## Quality gates (run by reviewer, not trusted)

- [ ] **`npm test` — not run, on purpose.** The local container `tapestry` is the agent-memory instance, and the full gate writes to it live. So there is no `npm run gate:status` line for this review. In its place, the scoped runs below went through the safe wrapper (`safe-run.sh`: stub `curl` and `docker` first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead `BRAINSTORM_BASE_URL` and `TAPESTRY_PORT`, `TAPESTRY_CONTAINER*` unset). Each run had a fresh temporary `HOME`. No run printed a `safebin:` line, and none created `$HOME/.tapestry`. CI's `npm test` on the PR is the full gate.
- [x] **`test/operations/lifecycle/store-on-volume.test.js` alone:** 22 passed, 0 failed, 0 skipped.
- [x] **`test/operations.test.js`** (every suite under `test/operations/`, the changed `backup`, `owner-assistant-backup`, `download-backup`, `upload-backup`, `list-backups`, `restore`, `status`, `migrate*` and `cache-counts` among them): `operations: 1864 passed, 0 failed, 20 skipped`. Lifecycle lines: backup 21/0, backup job 17/0, download-backup 7/0, list-backups 6/0, migrate 27/0, migrate job 6/0, owner's Tapestry Assistant 13/0, restore 23/0, status 9/0, store-on-volume 22/0, upload-backup 10/0. The 20 skips are scratch-stack and live suites that skip without a stack.
- [x] **The 18 suites outside `test/operations/` that load the store, its derive step, its resolver or the tapestry-key routes, one at a time:**
  - offload-guard 15/0, tapestry-key-put-await 3/0, brain-first-tapestry-authoring 11/0, tagging-edges-realtime-property 28/0, schema-save-finds-the-right-header 26/0, event-less-create-set 14/0;
  - concepts-list-shows-concepts-with-no-event 10/0, graph-only-concepts-in-tapestries 25/0, graph-rule-firmware 13/0, graph-rules-builder 26/0, firmware-element-sync 23/0, tagging-edges-wiring 87/0;
  - tapestry-per-concept-detail-views 17/0, firmware-nodes-hold-their-concepts-keys 11/0, word-elements-fit-the-installed-word-schema 9/0, community-reference-nostr-relay-stub 4/0, pass-3-finishes-in-minutes 8/0, external-cli 53/0.

  None of them opened a store under its `HOME`, and none tried `/var/lib/brainstorm`, which doesn't exist on this Mac. So the new default path changes none of them.
- [ ] **`npm run test:playwright` — not run.** The project's global setup GETs `/api/neo4j-health` through the preview proxy to `:7778`, which is the agent-memory instance. The UI change is two caption strings. `tests/brainstorm/offload-guard.spec.js` B2 and B3 check that each page mentions a backup (`/backup/i`; lines 237, 248, 276), and both new captions still do.
- [x] **Probes of the claims the tests can't reach** (scripts in the scratchpad, lmdb-js 3.5.2, run through the wrapper):
  - **LMDB's magic at byte 24.** `0xBEEFC0DE` is at byte 24, and at no other 4-byte offset in the first 64, in three files: a plain environment, its `db.backup(dir, true)` compacted copy, and the compacted copy of an empty store (32 KB). `looksLikeLmdb` is true for all three. `package.json` has required `lmdb ^3.5.2` since the store was added (`7cfebbe39`, 2026-03-24), so every legacy store was written by the same on-disk format.
  - **Replace, every entry or none.** In lmdb-js, `clearSync` and `putSync` run inside the enclosing `transactionSync` when called from it (`node_modules/lmdb/write.js:874–886` and `972–986`, flags 2 with no child bit; `open.js:477–490`). The probe ran `transactionSync(() => { clearSync(); putSync('only', 1); throw })` on a 50-entry store. It still held all 50 entries, with no `only`. The same call without the throw left 1 entry.
  - **Concurrent move.** Four child processes opened the store at once, over one legacy store of 2000 entries, in four rounds. Every round ended with 2000 entries in the new store and one `lmdb.moved-*` folder. Every child exited 0 and read 2000. In each round, the three that lost the race logged `could not move the legacy store … ENOENT … rename` (finding N1).
  - **No shared msgpack structures.** lmdb-js sets no `sharedStructuresKey` by default, and the store sets none. So a worker's `clearSync` can't leave the control panel decoding with stale structure ids.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] **Every acceptance criterion has a passing test.**
  - AC1: V1, V2, V3, M5.
  - AC2: M1–M4, M6, plus the concurrency probe above.
  - AC3: K1–K4, and B2, B7, O2 changed.
  - AC4: R1–R6, U1, U2.
  - AC5: D1. It falls short in part: see B1.
- [ ] **No criterion is silently dropped.** AC5, "the docs say what is true", is met for the four documents it lists. Two served texts still state the claim this story makes false (B1).
- [x] **No behavior added that isn't in the story.** The two UI captions are outside the story's list. Deviation 4 logs them, and they are needed: the old text became false.

### The Deviations, each checked

1. **The magic check before opening a legacy or restored `data.mdb`.** Accepted. The offset was confirmed by the probe. M6 and R4 cover it. `replaceFrom` throws on a bad member before it opens anything (`src/lib/tapestry-store.js:240`), and the restore rolls back (R4).
2. **The backup's count is read from a scratch copy.** Accepted. `countIn` (`tapestry-store.js:209–218`) copies `data.mdb` into `<backup>/.count-*` and removes it in a `finally`. If the worker dies there, the backup has no `manifest.json` yet, and `recoverIfStale` removes the whole incomplete folder (`_store.js:345–349`). K1 confirms the member's folder holds `data.mdb` alone.
3. **Upload makes each member's folder, and accepts a `tapestry-lmdb/` folder entry.** Accepted. `MEMBER_FOLDERS` is built from the member lists (`upload-backup.js:53`). A name is checked against `MEMBERS` and `OPTIONAL_MEMBERS` before its folder is made (`:68`), so a tar can't make a path outside `incoming`.
4. **Two UI captions.** Accepted. They are accurate: a backup carries the store as it was when taken, and the next derive writes over the entry. But the same claim was left in the offload routes' answer and in the OpenAPI reference (B1).
5. **M1 read one level too deep.** Legitimate, not a test bent to pass:
   - `LIVE`'s values are stored as they are: `writeStore` puts `{ updatedAt, data: { word } }` directly, and `get` returns the stored value. So `r.out.data.word` is the right path.
   - V1 writes through `s.put`, which wraps the value in a second envelope, so `.data.data.word` is right there.
   - M1's second assertion still compares the whole store with `LIVE`, unchanged.
   - Before the implementation, M1 failed for the reason the plan gives (nothing moved).

## ADR adherence

- [x] **Files changed match the ADR's implementation notes.**
  - `storePath()` and `legacyPath()` as Decision 1 and Amendment 1 (`tapestry-store.js:50–58`). The path is read at open (`:130`).
  - The move as Decision 2: open read-only with the same options; one transaction that puts only missing keys; close; then rename to `lmdb.moved-<stamp>` (`:92–124`).
  - `copyTo` uses `db.backup(dir, true)` (`:225–233`), and `replaceFrom` runs one transaction (`:239–254`).
  - In `_jobs.js`:
    - the copy is taken after `dumpTo`, before `start neo4j`, in both the backup (`:256`) and the safety backup (`:367`);
    - the replace runs after the transaction check and before the rollback decision (`:393–401`);
    - the store's warnings are given only for a backup that holds no store (`:466–470`).
  - `OPTIONAL_PLACES` anchors each optional member (`_store.js:37–40`). `membersOf` places them by those anchors (`:48–57`), and the manifest's `store` is optional (`:149`).
  - `HOLDS.storeEntries` (`_common.js:30`), restore's `store` schema (`restore.js:64–68`), and the scratch removal in `recoverIfStale` (`_store.js:350–353`).
- [x] **Layering respected.** The lifecycle jobs load the store lazily, through `tapestryStore()` (`_jobs.js:189`), so loading `_jobs.js` opens nothing.
- [x] **No new dependencies.** It uses `lmdb` and `fs` only.
- [x] **Data-loss paths, as invariant 4 asks:**
  - **The move deletes nothing.** The rename runs only after the transaction commits. A failed rename leaves the folder for the next open. A process that loses the race finds every key present and puts nothing.
  - **A `TAPESTRY_LMDB_PATH` equal to the legacy path moves nothing.** Any `TAPESTRY_LMDB_PATH` turns the move off (`:137`; M5).
  - **The restore replaces the store only after the load and its transaction check pass.** A replace that throws commits nothing, and the graph is loaded back from the safety dump. A replace that commits, followed by a later failure, leaves the backup's graph and the backup's store together, and the safety backup holds both as they were.
  - **The scratch folder is removed in a `finally`** (`_jobs.js:204–214`), and by `recoverIfStale` after a killed job.
- [x] **Manifest back-compatibility.**
  - Older backups stay valid: `store` and the member are both optional, and `version` stays 1 (K1, K4, R3).
  - Upload checks that an optional member is present exactly when the manifest names it (`upload-backup.js:96–99`; U2).
  - Restore hashes every member `payloadOf` names, the store's included (`_common.js:116–121`; R5).

## Concept-graph integrity

- [x] Handles: none touched.
- [x] Firmware: no concept or definition changed. No reinstall needed, as the story and the ADR say.
- [x] `/summaries`: not applicable. No new concept lookups.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging. The new `console.log` and `console.error` lines are the move's log lines, which Decision 2 asks for.
- [x] No commented-out code.
- [x] **Error paths: handled where it matters.** N2, N4 and N7 are edge cases, none blocking.
- [x] **Concurrency.**
  - Several processes moving at once is safe (probe), apart from a misleading log line (N1).
  - LMDB serializes the worker's replace and the control panel's writes across processes.
  - A derive already past its graph reads could write one stale cache entry just after a restore's replace. That is the same rebuildable-copy exception the ADR accepts for the backup. It is noted here, not a finding.
- [x] **Security.** The upload's folder creation is gated by the member whitelist. `recoverIfStale` checks the run id against `^[A-Za-z0-9_-]+$` before building the scratch path.

## House rules check

- [x] Concept Graph API authority respected. No concept work.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **B1 — `src/api/tapestry-key/index.js:224–226`, `:214`; `src/api/openapi.yaml:5331–5332`, `:5355–5356`.**
   - **What's wrong.** The offload routes' 410 answer tells every caller "the store is on no volume and in no backup". The OpenAPI reference for both routes says the same, and so does the handler's doc comment. This diff makes that false. It changed the same claim in BIBLE §4 and §29, in OPERATIONS §16 and in both UI captions (Deviation 4), but not in these three places. The API reference and the routes' own answer are documentation a caller reads, and AC5 is "the docs say what is true".
   - **Asked change.** Rewrite the reason in all three places to what is still true. For example: the content can be lost because the node's next derive writes over the entry; a backup taken since story 5 holds it only as it was then.
   - **Keep what the tests need.** `test/offload-guard.test.js` (`notRefusal`, lines 129–137) needs only "closed", a form of "lose" and "BIBLE §29", and D1 (line 304) needs "closed". Re-run `offload-guard.test.js` after the change.

### Non-blocking

1. **N1 — `src/lib/tapestry-store.js:118–122`.**
   - **What happens.** When several processes open the store at once (the control panel and a lifecycle worker, say), each one that loses the race logs `could not move the legacy store … ENOENT … the next open tries again`. Nothing is wrong at that point: the winner moved every entry. Three of four children did this in every probe round.
   - **Optional.** Treat `ENOENT` from `renameSync` as "already moved by another process": log at info, or not at all.
2. **N2 — `src/lib/tapestry-store.js:132–133`.**
   - **What happens.** `getDb()` runs `chmodSync(dir, 0o700)` on every first open, including on a folder the operator named with `TAPESTRY_LMDB_PATH`. Decision 1 says the folder is *made* mode 0700 if missing; it doesn't say an existing one is changed.
   - **The risk.** For a folder the process doesn't own, `chmodSync` throws `EPERM`, and the store no longer opens where it did. That cuts against AC1's "an instance that runs the store somewhere of its own choosing still can, as today". Inside a container, as root, it never throws.
   - **Optional.** Change the mode only on the default path, or only when the folder was just made.
3. **N3 — `src/lib/tapestry-store.js:95`.**
   - **What happens.** `path.resolve` doesn't follow symlinks. Suppose an operator once symlinked `/root/.tapestry/lmdb` to the new folder by hand. The move would then open the same environment a second time in one process, which LMDB warns against, before renaming the symlink. It is unlikely: no compose file does this.
   - **Optional.** Compare `fs.realpathSync` of both paths, guarded for a missing folder.
4. **N4 — `src/operations/catalog/lifecycle/_common.js:116–121`.**
   - **What happens.** A store member whose bytes match its manifest but aren't an LMDB is found only after the graph is offline and loaded. It costs a load and a rollback load (R4). The ADR accepts this.
   - **Optional.** Run `looksLikeLmdb` (a 28-byte read; it opens nothing, so it is safe in the control panel) in `verifyForRestore` and in the upload's checks. Such a backup would then be refused `damaged-backup` / `not-a-backup` before anything stops.
5. **N5 — tests.** Three paths the ADR names have no test of their own. They are correct by reading.
   - `recoverIfStale` removing a leftover `.restore-<runId>` (`_store.js:350–353`).
   - `membersOf` for a backup that holds both optional members, the owner's key and the store (expected order `…, identity/master-key, identity/owner-assistant.json, tapestry-lmdb/data.mdb, neo4j.dump`).
   - A replace that fails inside its transaction, not before it (R4 fails at the magic check). This reviewer's probe covers the lmdb-js semantics.

   **Optional.** Add them.
6. **N6 — `src/lib/tapestry-store.js:103–109`, `:245–248`.**
   - **What happens.** The move and the replace copy *decoded* values and re-encode them, so they don't copy raw bytes. The backup itself is an exact byte copy (`db.backup`). For the JSON envelopes the store holds today, the round trip is exact.
   - **Optional, for the two-tables story.** Once the value table holds arbitrary values, consider copying raw bytes (a binary-encoded view of both environments), so that "exact for any value" holds for the restore as well as for the backup.
7. **N7 — `src/operations/catalog/lifecycle/_jobs.js:256`, `:367`.**
   - **What happens.** A backup, and a restore's safety backup, now fail when the store can't be opened or copied. Before, neither depended on the LMDB. So a broken store also blocks the restore that might be used to repair the instance.
   - **Optional.** Add a sentence to OPERATIONS §16 on the way out: with the control panel stopped, move `/var/lib/brainstorm/tapestry-lmdb` aside, then restore.
8. **N8 — `engineering-team/epics/tapestry-lmdb-protocol.md:14`.**
   - **What happens.** The sentence "When this epic opened … the store is on no data volume and in no backup" reads as present tense, and is now false as a statement about today.
   - **Optional.** Change it to "was".

### Harness friction

1. The review workflow requires a quoted `npm run gate:status` line. On this Mac the full gate must not run (the container is the agent-memory instance), so a reviewer here can't meet that requirement, and has no documented substitute for it. The scoped wrapper runs above stand in for it. The workflow could name the substitute for this case, or say that CI's run on the PR is the gate of record. Worth an OPEN.md `meta` row if the session agrees.

## Verdict

**CHANGES_REQUESTED**

One blocking finding, B1: the offload routes' served 410 answer and the OpenAPI reference still say the store is on no volume and in no backup. The code itself checks out against the ADR, by test and by probe: the move, the backup's copy inside the offline window, the restore's all-or-nothing replace and its rollback, the manifest's back-compatibility, and the download and upload order. Once B1 is fixed and `offload-guard.test.js` passes again, this is a PASS.

## Once it passes (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Not applicable at this verdict.
- [ ] Completion detection. Not applicable at this verdict.

## Round 2

**Date:** 2026-12-08
**Diff:** `git diff 47bf121e9..HEAD` (HEAD `d957d274a`).

| Commit | What it holds |
|---|---|
| `c07c028e8`, `2d81d14c8`, `53b566d4e` | Harness only: this file's closing heading renamed so the verdict parser reads round 1 as written, and two `meta` ledger files. |
| `8bbd0217b` | Tests first: M7, M8, M9, R4 rewritten, R7, R8, U3, U4, D2. |
| `d957d274a` | The fixes. |

Every change was read in full. Line numbers below are at `d957d274a`.

### Gates, run again by the reviewer

All runs went through the safe wrapper, each with a fresh temporary `HOME`. No run printed a `safebin:` line, and no run wrote anything under `HOME`. `npm test` and Playwright were not run, for the round-1 reasons.

- **`store-on-volume.test.js` alone:** 30 passed, 0 failed, 0 skipped.
- **`test/operations.test.js`:** `operations: 1872 passed, 0 failed, 20 skipped`.
  - Lifecycle: backup 21/0, backup job 17/0, download-backup 7/0, list-backups 6/0, owner's Tapestry Assistant 13/0, restore 23/0, store-on-volume 30/0, upload-backup 10/0.
- **The suites B1 touches:** offload-guard 15/0, openapi-document 10/0, tapestry-key-put-await 3/0.
- **The tests-first claim, checked.** I extracted `8bbd0217b` (tests in, fixes not) into a scratch tree with `git archive` and ran `store-on-volume.test.js` there through the same wrapper: 24 passed, 6 failed.
  - The six that fail are M7, M8, M9, R4, U4 and D2. R7, R8 and U3 pass.
  - That is exactly the split the test plan records. So each new test that pins a fix fails without it.
  - The scratch tree was removed afterwards.

### Round-1 findings, each checked again

1. **B1 — fixed.**
   - **The change.** The 410 answer (`src/api/tapestry-key/index.js:224–225`), the handler's comment (`:214–215`) and both OpenAPI descriptions (`src/api/openapi.yaml:5331–5332`, `:5354–5355`) now give the reason that is still true: the node's next derive writes over the entry, under the same key.
   - **Re-derived.** `tapestry-derive.js` puts under `node.tapestryKey`, the offload wrote under the same key (BIBLE §29, "Write / derive path"), and nothing in the new text speaks of volumes or backups.
   - **Tests.** offload-guard still finds "closed", a form of "lose" and "BIBLE §29" (15/0). D2 pins the absence of "on no volume" and "in no backup" in both files.
2. **N1 — fixed.**
   - **The change.** `renameSync` failing with `ENOENT` while the legacy path is gone is now read as another process having moved it. It logs at info and returns (`src/lib/tapestry-store.js:124–133`). Any other rename failure still goes to the error branch, and the folder is left for the next open.
   - **The edge case.** By the time any process reaches the rename, its transaction has committed, so the entries are in whichever process renamed. The log's count of entries is this process's moved plus present, which is the legacy store's full count.
   - **Test.** M7 forces the race and finds no error logged.
3. **N2 — fixed.**
   - **The change.** `getDb()` sets 0700 only on a folder it makes (`:146–151`). A folder that is already there keeps its mode (M8: 0750 stays 0750).
   - **Where it's recorded.** The story's Deviations section. See N9 for a doc sentence this leaves slightly too broad.
4. **N3 — fixed.**
   - **The change.** `sameFolder` compares `realpathSync` of both paths, and falls back to `path.resolve` when either can't be resolved (`:61–63`). The move checks it (`:101`).
   - **Test.** M9 symlinks the legacy path to the store. Nothing is renamed and the store works.
5. **N4 — fixed.**
   - **The change.** `verifyForRestore` refuses a store member that isn't an LMDB with `damaged-backup`, after the hash checks and before `neo4j-admin … --info` (`_common.js:122–126`). The upload refuses it with `not-a-backup` (`upload-backup.js:105–107`).
   - **Safe in the control panel.** Both run there, and `looksLikeLmdb` is a 28-byte read that opens no environment. Loading `tapestry-store` opens nothing either, since the path is read only at open.
   - **The rollback stays.** It still covers a failure inside the replace's transaction.
   - **Tests.** R4, rewritten, now asserts 422 and that nothing stopped. U4 covers the upload.
   - **A change from ADR 0003 Decision 4.** The bad member is now caught before the graph goes offline, where Decision 4 had the replace find it. The story's Deviations section records this; see N10.
6. **N5 — fixed.** Each test reads correctly:
   - **R7** wraps `db.putSync` so the second put throws inside `replaceFrom`'s transaction. The live store keeps every entry.
   - **R8** leaves a dead restore's lock with a `.restore-<runId>` folder, and the next backup's recovery removes it.
   - **U3** checks `membersOf` with neither optional member, with the store alone, and with both. The expected order for both is the one round 1 gave.
7. **N6 — deferred to the two-tables story,** as round 1 suggested. Accepted.
8. **N7 — fixed.** OPERATIONS §16 has a new paragraph, "When the store can't be opened". Each claim was checked against the code:
   - **A failed backup keeps nothing.** `takeBackup`'s `finally` removes an unkept folder (`_jobs.js` `kept`).
   - **A restore fails at its safety backup, before any load.** `copyStoreInto(safetyFolder)` runs before `loadFrom`, and the unkept safety folder is removed.
   - **The graph comes back.** Both jobs' `finally` starts neo4j again.
   - **A job that dies is recovered.** `recoverIfStale` starts neo4j for an `offline` lock.
   - **The restart command is right.** `supervisorctl restart brainstorm` names the same program the restore's own restart does, and a fresh control panel makes an empty store at its first open.
   - **Moving the folder aside first matters.** The running control panel holds the old environment open, so the restart is needed after the move.
9. **N8 — fixed.** The epic now reads "the store was on no data volume". D2 pins it.

### New findings

#### Non-blocking

1. **N9 — `BIBLE.md:2081` ("folder mode 0700"), `OPERATIONS.md:1194` ("(mode 0700)").**
   - **What happens.** Since N2's fix, 0700 holds only for a folder the store makes. On a container's fresh volume that's always the case. But OPERATIONS §16's own advice, to copy `data.mdb` into `/var/lib/brainstorm/tapestry-lmdb/` by hand before a rebuild, makes the folder by hand, and it then keeps whatever mode it was given.
   - **Optional.** Say "made mode 0700", or add `chmod 700` to the hand-copy instruction.
2. **N10 — ADR 0003 Decision 4.**
   - **What happens.** It still says a member that isn't an LMDB is found by the replace and rolled back. Since N4, the restore's checks refuse it first. The story's Deviations section records the change.
   - **Optional.** A one-line amendment to the ADR at the next gate, so the ADR and the code say the same thing.

#### Harness

The two round-1 harness items are now ledger rows: `ledger/2026-12-08-review-gate-on-live-instance.md` and `ledger/2026-12-08-on-pass-heading-reads-as-verdict.md`. Both read accurately.

### Round 2 verdict

Every round-1 finding is fixed or deliberately deferred (N6), and each fix has a test that fails without it. The scoped gate is clean. The two new findings are optional and documentary.

**PASS**

The story's status is left for the session to flip, in the same commit as this review, as the closing section above describes.
