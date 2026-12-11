# Review: Story 110, what firmware made is read from the installed-firmware list

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff d54aa6f0e..be50f5585` (three commits: design `cf1059ef6`, failing tests `ffde70c09`, code `be50f5585`).

## Quality gates

- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] 38 suites the diff touches or feeds, run one at a time at the head: all passed. Among them `graph/firmware-from-list` 29, `installed-firmware-made` 9, `firmware-install-leaves-a-list` 8, `lifecycle/migrate` 34, `lifecycle/migrate-job` 10, `lifecycle/seed-firmware` 45, `graph/delete-concept` 57, `graph/list-misfits-whole-graph` 33, `rules/check-brain` 66, `rules/repair` 16.
- [x] `test/brains-launcher-repo.test.js` has no runner of its own, so `node` on the file prints nothing and exits 0. Run through its `run()`: 44 passed.
- [x] The reviewer read story 110, its test plan, ADR 0110, the whole diff and the callers of the changed helpers.
- [x] 122 mutations, one at a time, each file restored by `git checkout -- <file>` and `git status` checked clean before the next: 95 killed, 27 survived.
- [x] Probes outside the suites: 391 write calls compared between the base and the head over a seeded firmware with its list, and again with no list; `graph remove-from-concept` for all 88 firmware elements over the state the migration leaves (finding 1); `graph unlink-set` of a community link in four states (finding 2); the on-boot script against a stub `curl` that answers the route's real 500 body (finding 3); the install route with seven spellings of its flags (finding 4).
- [x] Protected paths: under `src/operations/rules/` one line changed, in `word-types-hold-concept-keys.js`. Nothing under `src/firmware/` or `firmware/`, and neither `docs/GRAPH_RULES.md`, `lifecycle/_seed.js` nor `src/operations/write.js`.
- [x] No person's name and no task id in any added line under `src/`, `tools/` or `test/`. The only added lines with the word "protected" are the test that forbids it.
- [x] `~/.tapestry` doesn't exist after the runs. The tree holds this file and nothing else new.
- [ ] Nothing was run against a real Neo4j, and no Docker.

## Spec and ADR adherence

- [x] AC1, Decision 1. The reader answers `listed`, `unlisted`, `none` and `unread`, and F3 asks for the headers of `KERNEL.slugs`, so it follows the table when the table grows. Two answers differ from the ADR's wording (finding 8).
- [x] AC2, AC3, with the list written by seed-firmware over an empty graph. 390 of 391 write answers are the same at the base and the head: 41 `update-concept` and 41 `delete-concept` refused `firmware-concept`, 76 renames and 76 deletes refused `firmware-node`, 22 `delete-set` refused `firmware-node`. All 41 headers, 438 nodes, 88 elements and 22 sets are recognised. The one that differs is finding 2.
- [ ] AC3 over the state the migration and the install route leave. Memberships are weaker there (finding 1).
- [x] `firmware-prunes` at 41 concepts. `firmwareSuperset` covers a superset whose header the list names, so it follows the installed firmware and not the files. S6 and S7 (every superset covered, none covered) are killed by OP6, which also shows the owner's own concept still links. In `unlisted` and `unread` it covers every header under the assistant, which is the window's rule. Not over-broad.
- [x] AC5, AC6, Decisions 5 and 6. With firmware and no list, all 391 writes of graph and rules answer 409 `firmware-unlisted` before they run, `rules repair` among them, and GT1 shows the same for a `graph batch` step. Reads answer. `import nostr`, `export nostr` and lifecycle aren't refused and call none of the firmware helpers. The install itself writes through the older `/api/normalize` routes, so the gate doesn't stop it.
- [x] AC7, Decision 7, as tested: seed-firmware runs through `callOperation` after a full successful install, and `list-not-written` answers 500. What the on-boot script does with that 500 is finding 3. The route's idea of a dry run is finding 4.
- [x] AC8, Decision 8. Nothing happens with a list or with no firmware. Otherwise a backup, then seed-firmware under the job's lock (G6, G12 and G13 are killed by MG7). A second run answers already applied. Backup before the first write is pinned by M2 through the shared job code: G14, which applies before the backup, is killed there. MG7 itself asserts only that a backup exists, which is enough while the job's order is shared.
- [x] On boot. The migration runs only in the branch where the firmware is installed and the marker matches, after the install loop. A failure is logged and the script exits 0 (B3 killed by BT3). The entrypoint starts the script in the background, so it can't hold the boot either way.
- [x] Rules: the slug-and-address assumption stays in `KERNEL`. `src/operations/write.js` isn't edited. The allowed list stands at 16 here (see the rebase note).

## Findings

### Blocking

1. **Over today's install with a list written on top, most firmware memberships can be taken out.** The probe used `seededOverTodayState()`, the fixture for what the migration and the install route leave. Each of the 88 firmware elements was put in a second concept first, so `last-concept` wouldn't answer for it. `graph remove-from-concept` then answers 200 for 67 of the 88 at the head. The base refuses 76 with `firmware-membership` and the other 12 with `made-elsewhere`. The relationship types' own elements are among the 67 (`authors`, `class-thread-initiation`). Over a list written on an empty graph all 88 are refused, which is why FH4 and OP passes hide it.

   The cause is in `firmwareMembership`'s third step. Today's install hangs these elements from the concept's superset (`relationship-type-superset HAS_ELEMENT authors`). Seed-firmware keeps that relationship as someone else's and records only the kept `the-set-of-relationship-types-for-nostr HAS_ELEMENT authors`, which the graph doesn't hold. The step looks for a listed `CLASS_THREAD_INITIATION` straight into the listed source and never climbs the list's own `IS_A_SUPERSET_OF` to a superset with a listed header. Counts over that state: 580 relationships listed, 356 kept (315 `HAS_ELEMENT`).

   Either the fixture is faithful and production instances lose this guard on the boot that migrates them, or it isn't and MG7, SL1 and SL2 prove less than they claim. **Fix:** from each source the list names for the node, walk the list's `IS_A_SUPERSET_OF` upward until a superset with a listed header; add a case to FH4 over `seededOverTodayState()` that asserts all 76.

2. **The links to the curators' supersets are no longer guarded.** Today's install wires `IS_A_SUPERSET_OF` from a firmware concept's superset to the curator's superset for each community reference (five in firmware 1.0.0). `graph unlink-set` of `tag-superset` from the curator's `tag-superset` answers 409 `firmware-link` at the base and 200 `unlinked` at the head with a list. It answers 200 in `unread` too. The list's `graph.relationships` never names that link, since the far end isn't the assistant's. UL11 passes because its list is written by hand. **Fix:** count a link as firmware's when `installedFirmware.references` names its far end, and give UL11 a list seed-firmware wrote.

### Non-blocking

3. **`list-not-written` doesn't make the on-boot script try again (medium).** Decision 7.6 says the 500 is there so the script retries. The body is `{ "success": false, "code": "list-not-written", ..., "install": { "success": true, ... } }`, and the script tests the answer with the substring `"success":true`. Run against a stub that answers that body, the script logged "firmware v2 is installed", wrote the marker and went on to the migration. So the migration on the same boot is the only second try, and when it fails too the marker stays and the next boot installs nothing. No BT case feeds the script the route's real 500. **Fix:** test for `"code":"list-not-written"` first in the script, or leave `install` out of the 500 body, and add the BT case.

4. **The route and the install disagree on what a dry run is (medium).** `notRun` tests `dryRun === true` and `pass1 === false || pass2 === false`. `src/firmware/install.js` tests truthiness. With `{ "dryRun": 1 }`, `{ "dryRun": "true" }`, `{ "pass2": 0 }`, `{ "pass1": null }` or `{ "pass2": "" }` the install does nothing or half, and the route then runs seed-firmware, which writes the whole firmware and a list. `list.state` answers `written`. **Fix:** read the three flags the way the install does, in one shared function, and add the cases to IR.

5. **A failing migration takes a new backup on every boot (medium).** The plan can't foresee a refusal from seed-firmware. In MG9's state (a node of the owner's at the list's address) each boot plans, takes a backup with the graph offline, and fails again. A search of `_store.js`, `_jobs.js` and `backup.js` found nothing that prunes backups. **Fix:** have the plan run seed-firmware's own checks dry and answer `needsBackup: false` with the refusal when it would refuse, or skip the backup when the last run of this migration failed the same way and the graph hasn't changed.

6. **An instance without `tapestry-keys` stays in the window after boot (medium).** The migration requires `tapestry-keys`, the script runs only `installed-firmware-list`, and nothing on boot runs `tapestry-keys`. On such an instance every graph and rules write answers `firmware-unlisted` until someone runs two commands by hand, and the log line names only the second. **Fix:** name both commands in the script's log line when the answer's code is `run-tapestry-keys-first`, and say in the ADR which instances this covers.

7. **The refusals in `unread` and the new wording have no test (medium).** M2 (leaving a concept not guarded outside `listed`), U2 (`unlink-set` lets a link go when it only may be firmware's) and S8 (`firmware-prunes` off outside `listed`) survive. The gate covers `unlisted`, so these lines guard `unread` alone, and GT5 tries one write there. M7 and U1 drop the separate wording for a link or membership that "may be firmware's own" and survive: that wording is one of the builder's departures and no test reads it. **Fix:** in GT5 also call `remove-from-concept`, `unlink-set` and `link-set`, and assert the code and the words.

8. **Two reader answers differ from the ADR (low).** In `listed`, `isFirmwareConcept` answers only what the list names, where Decision 1 says the kernel's concepts count too. In `none`, `isFirmwareNode` answers true for a kernel header's address, where the ADR says false; R13 gives the ADR's answer and survives. Three more survive in the reader: R10 (any kind counts as a header), R22 (a list's slug and a caller's name are no longer matched through the kernel's alias) and R25 (direction ignored in `listed`). **Fix:** settle each in the ADR, then pin it in IM1 and IM3. For R22, list one relationship by a slug whose name differs.

9. **The one changed rule line isn't pinned, and `wayOn` reads as a fragment (low).** W1 (the full stop kept) and W2 (another `wayOn`) survive. "Then repair again." has nothing before it to follow once `why` and `wayOn` are shown apart. **Fix:** "Run the command above, then repair again.", with an assertion on both fields in WT1.

10. **Seed-firmware takes any live lock for the caller's (low).** F1 reduces the check to "a lock exists" and survives. A `heldLock` that names another run should be refused. F5 (the reload without `invalidate`) survives too, so a snapshot under five seconds old would keep the old state after the transaction. **Fix:** one case in SF1-110 with a lock held by a different run id, and one in SF3-110 that loads the reader just before the run.

11. **The route's two edges are untested (low).** IR10 (a throw from `callOperation` rethrown instead of answered) and IR9 (the work after the answer run at once) survive. The IR suite stubs both the install and `callOperation`, so no test runs the real route over the real seed-firmware. **Fix:** an IR case whose `callOperation` throws, and one run of the route over the fake graph with neither stub.

12. **Three migration lines aren't pinned (low).** G10 (the plan without `invalidate`), G11 (seed-firmware's work after the answer never run) and G15 (the note's words) survive. `applyList` also throws the "carries no firmware files" words whenever the second plan has no `carried`, which includes a second plan that answers `listed` because something else wrote the list during the backup. **Fix:** answer applied in that case, and assert the note in MG7.

13. **The harness's departures are thinly pinned (low).** HD1 kills H5. H1 (a list added though `firmwareList: false`), H2 (the default list never taken back), H3 (a changed list taken back too), H4 (`externalCliServer` adds none) and H6 (the default list without the relationship types' elements) survive the suites run against them. The departures themselves are sound: without a default list every older graph suite would sit in the window. **Fix:** HD cases for take-back and for `keepFirmwareList`.

### Left

1. S13, FS15 and FS25 tested `_sets.js`'s `firmwareLinks` and `_concepts.js`'s `firmwareHeadersIn`, which the story removes. Removing them is right. S13's subject, the community links, is what finding 2 lost, so its replacement belongs with that fix.
2. MG7 and MG9 move the state under a new assistant with a real key because a backup needs one. Justified.
3. Ten `nostr-relay-superset` links in the fixture for today's install aren't firmware's at the head. The prune removes them and `last-parent` answers first.
4. I7 (the gate checked before the load as well) survives: a stale snapshot could refuse for up to five seconds. C6 and B6 are equivalent mutants.
5. The on-boot script's `sed` for `state` is greedy and takes the last `"state"` in the answer.
6. Rebase onto staging (`f0a186674`) conflicts in `src/lib/installedFirmware.js` (the header comment and the exports line), `_concepts.js` (staging still defines and exports `firmwareHeadersIn`, and its FS6, FS15 and FS25 expect it), `lifecycle/status.js` (three descriptions), `test/helpers/installedFirmwareGraph.js` and five test files. FL1's count needs recounting: 16 here, 19 on staging. The branch that rewrites the keyless refusals merges cleanly into every source file this story changes; only `names-from-reader.test.js` conflicts.
7. Staging has 17 kernel slugs. IM7 asserts `concepts.length === 17` for the kernel and dog, which becomes 18. The helper's `SLUGS` lists 16 by hand. "Sixteen" stands in the reader's header comment, three `status.js` descriptions, IM3's name and `firmwareListGraph.js`.

## Mutations

122 run, 95 killed, 27 survived. One runner fault was caught and corrected: its failure check matched "500 failed" in a test's name, so nine migration mutants were run again against the suite's summary line.

| File | Run | Killed | Survived |
|---|---|---|---|
| `src/lib/installedFirmware.js` | 25 | 20 | R10, R13, R22, R24, R25 |
| `src/operations/index.js` | 7 | 6 | I7 |
| `src/operations/declaration.js` | 3 | 3 | |
| `_concepts.js`, `_elements.js`, `_sets.js`, `_memberships.js` | 26 | 22 | C6, S8, M2, M7 |
| `unlink-set.js`, `update-node.js`, `delete-node.js`, `delete-set.js`, `_allMisfits.js`, `describe-node.js`, `list-misfits.js` | 9 | 7 | U1, U2 |
| `src/api/firmware/installRoute.js` | 15 | 13 | IR9, IR10 |
| `_migrations.js`, `_jobs.js`, `migrate.js` | 15 | 12 | G10, G11, G15 |
| `lifecycle/seed-firmware.js` | 5 | 3 | F1, F5 |
| `rules/word-types-hold-concept-keys.js` | 3 | 1 | W1, W2 |
| `tools/firmware-on-boot.sh` | 8 | 7 | B6 |
| test helpers | 6 | 1 | H1, H2, H3, H4, H6 |

Every refusal decision in the `listed` state is killed: C1 to C5, E1, E2, S1 to S7, M1, M3 to M6, M8, N4, and the gate's I1 to I6 and D1 to D3. The survivors that matter are in findings 7 to 13.

## Verdict

**FAIL.** Findings 1 and 2 make firmware's protection weaker than at the base in the `listed` state, on the instances this story migrates. Fix both, with tests over the state the migration leaves, then fix 3 and 4 before the next round.

## Round 2

**Date:** 2026-12-11
**Diff:** `git diff be50f5585..445674e6e` (tests `2cbe50475`, fixes `445674e6e`).

### Gates

- [x] Ten suites the fixes touch, one at a time: `installed-firmware-made` 9, `graph/firmware-guards-over-today` 3, `graph/firmware-from-list` 33, `graph/unlink-set` 21, `graph/remove-from-concept` 36, `firmware-install-leaves-a-list` 11, `lifecycle/migrate-job` 14, `lifecycle/migrate` 34, `rules/word-types-hold-concept-keys` 10, and `brains-launcher-repo` through its `run()` 46. All passed.
- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] The round 1 write probe run again by the reviewer in four states, and at the base in the fourth. The on-boot script run against a stub `curl` with seven sets of answers.
- [x] 34 fresh mutations on the new lines: 19 killed, 15 survived.
- [x] `~/.tapestry` absent. The tree holds this file's change and nothing else.

### The thirteen findings

1. **Closed.** Over the state the migration leaves, with each element in a second concept, `remove-from-concept` refuses all 88: 76 `firmware-membership`, 12 `made-elsewhere`, as the base does. The same in `unread`. MB1 (no climb) is killed by FG1.
2. **Closed.** `unlink-set` of the curator's superset answers 409 `firmware-link` in `listed` and in `unread`, and `firmware-unlisted` in the window. MR1, MR6, MR8 and SL1 are killed by FG2.
3. **Closed.** The route's real 500 body writes no marker and the install is tried again, up to `FIRMWARE_ON_BOOT_TRIES`. The install's own answer puts `success` first, so a good install still starts `{"success":true`.
4. **Closed.** N1 to N3 killed by IR9 and IR3.
5. **Closed as asked, with a new cost.** See finding R2-1.
6. **Closed.** `tapestry-keys` runs first (B11 killed by BT1). See the script's checks below.
7. **Closed.** FG3 calls the three operations in `unread` and reads the words.
8. **Closed.** The ADR's table now gives the code's answers, and IM1 to IM4 pin them.
9. **Closed.** W4 killed by WT1.
10 to 13. **Closed.** SF1's other-run lock, SF3's fresh snapshot, IR10 and IR11, MG11 to MG13 and HD4 to HD7 are there and pass.

### The `none` state

The builder's probe is right about the numbers. Over today's install with every kernel header taken out, the head allows 239 of 330 writes (88 renames, 88 deletes, 62 `remove-from-concept`, the reference's `unlink-set`) and the base refuses all of them from the files. So the base is stronger over that graph.

A real instance doesn't reach it. Today's install writes all 41 headers in manifest order before any element, set or link, and the second header it writes is `superset`, a kernel concept. The only graph with firmware and no kernel header is the one between the first header (`node-type`) and the second of an interrupted first install. It holds no element, set or link, and writes to a firmware header answer `not-installed` at the base and at the head while the kernel is missing (25 of 25 in the probe, both sides). Seed-firmware writes in one transaction, so it leaves no half state, and a list that names no header falls through to F3. With any kernel header present the state is `unlisted` and every write is refused. Not blocking. The ADR should say this in Decision 1, since "expected" is all it says now.

### The on-boot script

- **The success match.** `already-applied`, `running` and `done` all start `{"success":true`. Every refusal and failure starts `{"success":false`. An error text can't hold a bare `"success":true` or `"code":"busy"`, since JSON escapes the quotes; the probe confirmed one call and a logged failure for both.
- **The retry loop is bounded.** Busy throughout with `MIGRATE_TRIES=4`: four calls, then the failure is logged and the script exits 0. Only `busy` is asked again; `run-tapestry-keys-first`, `failed` and silence are logged once.
- **It can't hold the boot.** The entrypoint starts the script in the background. Its own worst case is two calls of 660 s and 120 short ones 5 s apart.
- **Order.** `tapestry-keys`, then `installed-firmware-list`, both only after the firmware is installed and the marker matches.

### Findings

#### Blocking

None.

#### Non-blocking

R2-1. **A reused backup has no limit on its age, and what ends the reuse isn't tested (medium).** `keptBackup` asks only that the last finished run of this migration failed and that its backup is whole. Nothing compares the backup with the graph. So a backup is reused after the graph changed: after weeks of imports, or after the owner restored a different backup in between. A run that then succeeds records that old backup as its own, and `lifecycle status` shows it as the backup taken before the migration. The ADR names the cost for imports and chooses it. It doesn't cover a restore in between, and it sets no bound. Seven of the nine mutants here survive: K1 (a successful run's backup reused), K2 (a backup no longer whole), K3 (another migration's failed run), K4 (the first run, not the last), K8 (no files carried), J1 and J2 (the run record or the answer not naming the backup). MG14 shows only that reuse happens. **Fix:** stop the reuse when a restore finished after the backup, and past a stated age; say in the run's note that the backup was reused and when it was taken; add cases for each condition that ends the reuse.

R2-2. **`madeReference` outside `listed` is untested (low).** MR2, MR3 and MR7 loosen the `unlisted` and `unread` test (either end anyone's, any far node) and survive. They guard more, never less. MR4 (the referenced concept's kind not checked) and SL2 (the reference's own wording) survive too. **Fix:** in FG2's unread case, assert that the owner's own link to another author's set that isn't a superset still goes.

R2-3. **Two script lines aren't pinned (low).** B10 (the migration's answer matched anywhere) and B13 (the default of 120 tries) survive. B10 can't differ for a real answer.

#### Left

1. Running `tapestry-keys` on every boot means the oldest instances take that migration's backup, with the graph offline, on the first boot after this ships. The ADR gives the reason for running it and doesn't name this cost.
2. A persistent `list-not-written` now repeats the whole install up to 120 times in a boot, as Decision 7.6 intends.
3. MB3 (no guard against a cycle) is equivalent unless the list holds a cycle of supersets.
4. The rebase notes of round 1 (Left 6 and 7) still stand.

### Mutations

| File | Run | Killed | Survived |
|---|---|---|---|
| `src/api/firmware/installRoute.js` | 3 | 3 | |
| `src/lib/installedFirmware.js` | 8 | 4 | MR2, MR3, MR4, MR7 |
| `graph/_memberships.js` | 3 | 2 | MB3 |
| `graph/_sets.js` | 2 | 1 | SL2 |
| `lifecycle/_jobs.js` | 2 | 0 | J1, J2 |
| `lifecycle/_migrations.js` | 8 | 3 | K1, K2, K3, K4, K8 |
| `rules/word-types-hold-concept-keys.js` | 1 | 1 | |
| `tools/firmware-on-boot.sh` | 7 | 5 | B10, B13 |

### Verdict

**PASS WITH FIXES.** Both blocking findings of round 1 are closed in all four states, and the `none` state isn't one an instance reaches with anything to guard. R2-1 needs a fix or the owner's ruling before the story is Done: the backup this migration names can be far older than the run, and the rules that end its reuse have no test. The story's status is left as it is.

## Round 3

**Date:** 2026-12-11
**Diff:** `git diff b4b435486..9371d9baa` (tests `9a4f1df2d` and `1dfa970f0`, fixes `2c975556e` and `9371d9baa`).

### Gates

- [x] Seven suites, one at a time: `lifecycle/migrate-job` 16, `lifecycle/migrate` 34, `lifecycle/seed-firmware` 45, `lifecycle/backup` 21, `installed-firmware-made` 9, `graph/firmware-guards-over-today` 3, and `brains-launcher-repo` through its `run()` 47. All passed.
- [ ] `npm test` and the full `test/operations.test.js`: not run here.
- [x] 24 fresh mutations on `_jobs.js`, `_migrations.js` and `_store.js`: 18 killed, 6 survived.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` absent. The tree holds this file's change and nothing else.

### The four checks

1. **Every `wroteNothing` path runs before a commit.** Read in `seed-firmware.js` and `_seed.js`:
   - `no-assistant`, `firmware-unreadable` and `unknown-version` are thrown before the lock is taken.
   - `busy` comes from `heldBy` or `C.begin`, before the transaction opens.
   - `address-held` and `not-firmware` are thrown by `S.plan`, inside `graph.writeTransaction`, so the transaction rolls back. `_seed.js` has no other refusal.
   - The steps after the commit (`refreshCache`, `reloadReader`, `rulesCheck`) throw no refusal of their own. An error there answers 500 `failed`, which isn't in the set.
   - In the job, `applying` is set on the line before `m.apply`. Everything before it (the backup, both plans) writes nothing to the graph. A job that is killed never reaches the `catch`, so its record has no `wroteNothing`.
   - `applyList`'s two own `wroteNothing` errors come before `callOperation`.
2. **No path loses the backup from before a write.**
   - Each attempt takes its own backup before its own write, so the first attempt that may have written holds a copy from before any write. `failedAttemptBackups` keeps that one and M2, M3, M8 and M15 (none kept, the last kept, the kept one removed, the order turned) are all killed.
   - An owner's backup is never a candidate: only a `backup` named in a finished `migrate` run of this migration counts, and only with the note `Before lifecycle migrate installed-firmware-list` (M5 and M7 killed).
   - A run still going has no outcome and isn't looked at. Two migrations can't run at once: the second is refused `busy` by the lock, and the pruning runs under that lock.
   - A run found dead is recorded `interrupted` with `finishedAt` by `recoverIfStale`, and a job that exits without a result is recorded `failed`. Neither has `wroteNothing`, so each counts as one that may have written.
   - The worker merges its final record into the run file, so `backup`, `wroteNothing` and `backupDeleted` survive the write of the outcome.
3. **A successful run names its own backup.** `backup` is the id `takeBackup` returned in that run. Attempts before a `done` run aren't looked at again (M4 killed), so the kept first backup stays until the owner removes it, and Decision 8 now says so.

### Findings

#### Blocking

None.

#### Non-blocking

R3-1. **The set of codes isn't pinned (low).** M9 adds `graph-unavailable` to `SEED_REFUSALS_BEFORE_WRITE` and survives; M10 (`failed`) is killed. A code added there by mistake would let a later attempt delete a backup from before a write. **Fix:** one assertion that the set is exactly the six.

R3-2. **Three lines without a test (low).** J5 (a failure before `apply` not marked) and M13 (no files carried not marked) only keep a backup longer. J9 lets every migration prune, and no test shows `tapestry-keys` and `event-less-nodes` leaving their failed attempts' backups alone. **Fix:** a case over a failed `tapestry-keys` run followed by another.

R3-3. **`removeBackup` (low).** S1 leaves the folder under `.removing-<id>` and survives, so a leak of disk there would go unseen. S2 drops the id check and survives; its one caller passes ids from run records.

#### Left

1. The story's status already read Done at `9371d9baa`, before this round.
2. The rebase notes of round 1 (Left 6 and 7) still stand.

### Mutations

| File | Run | Killed | Survived |
|---|---|---|---|
| `lifecycle/_jobs.js` | 7 | 5 | J5, J9 |
| `lifecycle/_migrations.js` | 15 | 13 | M9, M13 |
| `lifecycle/_store.js` | 2 | 0 | S1, S2 |

### Verdict

**PASS.** R2-1 is closed: no backup is reused, each attempt takes its own, and the copy from before the first write is kept. R3-1 to R3-3 can go in a follow-up.
